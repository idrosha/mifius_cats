package sim

import (
	"errors"
	"fmt"
	"sort"
	"strings"

	"github.com/idrosha/mir_games/battle/internal/content"
)

var errRunaway = errors.New("battle runaway")

const squadBotTurnCap = 120

func isHealCard(card content.CardDef) bool {
	if hasTag(card.Tags, "heal") {
		return true
	}
	for _, op := range card.EffectOps {
		if op["op"] == "heal" {
			return true
		}
	}
	return false
}

func cardAppliesTaunt(card content.CardDef) bool {
	if hasTag(card.Tags, "taunt") {
		return true
	}
	for _, op := range card.EffectOps {
		if op["op"] == "apply_status" && op["status"] == "taunt" {
			return true
		}
	}
	return false
}

// enemyThreatensBackline — pitboss / backline / center kits that punish no-taunt (D-090 edge clears).
func enemyThreatensBackline(b *Battle, side Side) bool {
	foe := SideP2
	if side == SideP2 {
		foe = SideP1
	}
	for _, u := range b.living(foe) {
		if isPitbossUnit(u) {
			return true
		}
		for _, c := range u.Deck {
			if c.TargetRule == "backline" || c.TargetRule == "center" {
				return true
			}
		}
	}
	return false
}

func healAmount(card content.CardDef) int {
	n := 0
	for _, op := range card.EffectOps {
		if op["op"] == "heal" {
			if v, ok := op["amount"].(float64); ok {
				n += int(v)
			} else if v, ok := op["amount"].(int); ok {
				n += v
			}
		}
	}
	return n
}

func allyNeedsHeal(b *Battle, side Side) bool {
	return maxAllyMissingHP(b, side) > 0
}

func cardHasCleanse(card content.CardDef) bool {
	for _, op := range card.EffectOps {
		if op["op"] == "cleanse" || op["op"] == "mint" {
			return true
		}
	}
	return hasTag(card.Tags, "cleanse") || hasTag(card.Tags, "mint")
}

func allyNeedsCleanse(b *Battle, side Side) bool {
	for _, u := range b.living(side) {
		if u.hasStatus("stun") || u.hasStatus("sleep") || u.hasStatus("freeze") {
			return true
		}
	}
	return false
}

// maxAllyMissingHP — largest MaxHP−HP among living allies (0 if full).
func maxAllyMissingHP(b *Battle, side Side) int {
	max := 0
	for _, u := range b.living(side) {
		miss := u.MaxHP - u.HP
		if miss > max {
			max = miss
		}
	}
	return max
}

func enemyHasLivingSupport(b *Battle, side Side) bool {
	for _, u := range b.living(opposite(side)) {
		if u.Role == "support" {
			return true
		}
	}
	return false
}

func isPitbossUnit(u *Unit) bool {
	return u != nil && strings.Contains(u.ID, "pitboss")
}

// pitbossCanAffordAttack — living pitboss has a playable attack at ≤ energy.
func pitbossCanAffordAttack(b *Battle, side Side, energy int, skip map[string]bool) bool {
	for _, u := range b.turnUnits(side) {
		if !isPitbossUnit(u) || u.hasStatus("stun") || u.hasStatus("sleep") {
			continue
		}
		for hi, cardIdx := range u.Hand {
			key := fmt.Sprintf("%s#%d", u.ID, hi)
			if skip != nil && skip[key] {
				continue
			}
			card := u.Deck[cardIdx]
			if card.Atk <= 0 || card.Cost > energy {
				continue
			}
			if ClawBlocksRuffle(u, card.Tags) {
				continue
			}
			targets := b.SelectTargets(u, card.TargetRule, "", hasTag(card.Tags, "ambush"))
			if needsTarget(card.TargetRule) && len(targets) == 0 {
				continue
			}
			return true
		}
	}
	return false
}

// healWouldStarvePitboss — spending healCost would leave the pitboss unable to attack
// while it still could with current energy (Andrew: ch2 boss idle while healers spend all E).
func healWouldStarvePitboss(b *Battle, side Side, energy, healCost int, skip map[string]bool) bool {
	if healCost > energy {
		return false
	}
	if !pitbossCanAffordAttack(b, side, energy, skip) {
		return false
	}
	return !pitbossCanAffordAttack(b, side, energy-healCost, skip)
}

// ChooseAction — deterministic scripted-deck AI for PvE bots (and optional auto-play).
// Prefers: affordable attack cards by atk desc, then shield/heal, else end turn.
func (b *Battle) ChooseAction() Action {
	return b.chooseActionSkipping(nil)
}

func (b *Battle) chooseActionSkipping(skip map[string]bool) Action {
	side := b.Active
	budget := b.aiEnergyBudget(side)
	type cand struct {
		unit     *Unit
		handIdx  int
		priority int // higher first
	}
	var cs []cand
	for _, u := range b.turnUnits(side) {
		if u.hasStatus("stun") || u.hasStatus("sleep") {
			continue
		}
		for hi, cardIdx := range u.Hand {
			key := fmt.Sprintf("%s#%d", u.ID, hi)
			if skip != nil && skip[key] {
				continue
			}
			card := u.Deck[cardIdx]
			if card.Cost > budget {
				continue
			}
			if ClawBlocksRuffle(u, card.Tags) {
				continue
			}
			targets := b.SelectTargets(u, card.TargetRule, "", hasTag(card.Tags, "ambush"))
			if needsTarget(card.TargetRule) && len(targets) == 0 {
				continue
			}
			p := 0
			if card.Atk > 0 {
				p = 100 + card.Atk
				// Bias toward spending remaining energy this action.
				if card.Cost == budget {
					p += 5
				}
				// Shared side E: pitboss strike first (mass cost-2 is still one hit).
				if isPitbossUnit(u) {
					p = 220 + card.Atk + card.Cost*10
				}
				// D-042 chess: prefer backline when enemy healers/supports still up.
				if card.TargetRule == "backline" && enemyHasLivingSupport(b, side) {
					p += 40
				}
				// Prefer center focus when scripted (ch2 rangers / mid priority).
				if card.TargetRule == "center" {
					p += 15
				}
				// Support poke is last resort — heal/stand when allies are hurt.
				if u.Role == "support" && !isPitbossUnit(u) {
					if allyNeedsHeal(b, side) {
						p = 30 + card.Atk
					} else {
						p = 45 + card.Atk
					}
				}
				// D-043 ch4: solo support (necro after assassins fall) hunts the rear.
				if u.Role == "support" && card.TargetRule == "backline" && len(b.living(side)) == 1 {
					p += 45
				}
				// Attack+taunt bash: still raise taunt before swinging into backline bosses.
				if u.Role == "tank" && !isPitbossUnit(u) && cardAppliesTaunt(card) &&
					enemyThreatensBackline(b, side) && !u.hasStatus("taunt") {
					p = 145 + card.Atk
				}
			} else if u.Role == "support" && isHealCard(card) && allyNeedsHeal(b, side) {
				// Heal with leftover E after boss, but never starve a living pitboss attack.
				// Soften overheal: small chips don't dump all E into heal (lets REF burn healers).
				miss := maxAllyMissingHP(b, side)
				starve := healWouldStarvePitboss(b, side, budget, card.Cost, skip)
				healAmt := healAmount(card)
				chipSoft := miss < max(healAmt+2, 8)
				if starve || chipSoft {
					p = 55 + healAmt // below pitboss (~220) and soldier attacks (~100+)
				} else {
					p = 160 + healAmt
				}
				// Pitboss taunt→stun: cleanse before the next leap ignores tank (D-051 / D-090).
				if cardHasCleanse(card) && allyNeedsCleanse(b, side) {
					p = 200 + healAmt
				}
			} else if u.Role == "support" && cardHasCleanse(card) && allyNeedsCleanse(b, side) {
				p = 195 // cleanse stun even when HP is full
			} else if card.Shield > 0 || cardAppliesTaunt(card) {
				p = 50 + card.Shield
				if u.Role == "tank" && !isPitbossUnit(u) {
					p += 10 // tanks spend their 1E on defend or attack
					// Keep taunt up vs backline/center/pitboss so support·DPS survive (edge clears).
					if cardAppliesTaunt(card) && enemyThreatensBackline(b, side) && !u.hasStatus("taunt") {
						p = 135 + card.Shield
					}
				}
			} else {
				p = 40 // buff / other
			}
			cs = append(cs, cand{unit: u, handIdx: hi, priority: p})
		}
	}
	if len(cs) == 0 {
		return Action{Kind: ActionEndTurn}
	}
	sort.SliceStable(cs, func(i, j int) bool {
		if cs[i].priority != cs[j].priority {
			return cs[i].priority > cs[j].priority
		}
		if cs[i].unit.Lane != cs[j].unit.Lane {
			return cs[i].unit.Lane < cs[j].unit.Lane
		}
		return cs[i].handIdx < cs[j].handIdx
	})
	best := cs[0]
	return Action{
		Kind:      ActionPlayCard,
		UnitID:    best.unit.ID,
		HandIndex: best.handIdx,
	}
}

// aiEnergyBudget — energy a bot trio may spend. 6v6/9v9 bot trios on a side with players spend only
// their own fresh energy: the team Reserve the players banked is left for the player trios.
func (b *Battle) aiEnergyBudget(side Side) int {
	ps := b.player(side)
	if b.Squad() && b.HumanSlot(side, 0) && !b.HumanSlot(side, b.ActiveTrio) {
		return max(0, ps.Energy-ps.Reserve)
	}
	return ps.Energy
}

// submitAIAction plays the best legal card, retrying other hand slots on reject
// so leftover energy is not dumped on an empty end-turn.
// Uses applyAction (no Events clear) so AdvancePvEBots can accumulate hit cues after endTurn.
func (b *Battle) submitAIAction() error {
	if a, ok := b.aiPotion(); ok {
		if err := b.applyAction(a); err == nil {
			return nil
		}
	}
	tried := map[string]bool{}
	for {
		a := b.chooseActionSkipping(tried)
		if a.Kind == ActionEndTurn {
			return b.applyAction(a)
		}
		key := fmt.Sprintf("%s#%d", a.UnitID, a.HandIndex)
		tried[key] = true
		if err := b.applyAction(a); err != nil {
			if len(tried) > 32 {
				return b.applyAction(Action{Kind: ActionEndTurn})
			}
			continue
		}
		return nil
	}
}

// AutoPlay runs both sides with ChooseAction until finished or maxTurns.
func (b *Battle) AutoPlay(maxTurns int) error {
	guards := 0
	for !b.Finished() {
		if b.Turn > maxTurns {
			b.Result = ResultTimeout
			b.record("timeout", nil)
			return nil
		}
		if err := b.submitAIAction(); err != nil {
			return err
		}
		guards++
		if guards > 5000 {
			return errRunaway
		}
	}
	return nil
}

// AdvancePvEBots runs scripted AI while it is the P2 turn.
// Used after interactive SubmitAction so the player sees P1 again without inventing combat on the client.
// Soft-launch bot-MM: ModePvP advances scripted P2 (HUD labels AI smoke). Live human MM sets P2Human — skip (D-061).
func (b *Battle) AdvancePvEBots() error {
	if b.Mode != ModePvE && b.Mode != ModePvP {
		return nil
	}
	if b.Squad() {
		// 6v6/9v9: bot trios of either side play until a human trio holds the turn.
		// A wiped human trio leaves bots to finish the fight; squadBotTurnCap bounds that run.
		guards := 0
		for !b.Finished() && !b.HumanSlot(b.Active, b.ActiveTrio) {
			if b.Turn > squadBotTurnCap {
				b.Result = ResultTimeout
				b.record("timeout", nil)
				return nil
			}
			if err := b.submitAIAction(); err != nil {
				return err
			}
			guards++
			if guards > 20000 {
				return errRunaway
			}
		}
		return nil
	}
	if b.Mode == ModePvP && b.P2Human {
		return nil
	}
	guards := 0
	for !b.Finished() && b.Active == SideP2 {
		if err := b.submitAIAction(); err != nil {
			return err
		}
		guards++
		if guards > 500 {
			return errRunaway
		}
	}
	return nil
}
