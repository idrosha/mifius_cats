package sim

import "fmt"

// Battle potions — FULL-SPEC §3.4 / D-080. ≤1 per potionId per battle loadout.
const (
	PotionHeal    = "potion_heal"
	PotionEnergy  = "potion_energy"
	PotionCleanse = "potion_cleanse"

	potionHealPct = 30
)

func (b *Battle) potions(side Side) map[string]bool {
	if side == SideP1 {
		return b.PotionsP1
	}
	return b.PotionsP2
}

// PotionAvailable reports whether side still holds an unused potionId.
func (b *Battle) PotionAvailable(side Side, potionID string) bool {
	return b.potions(side)[potionID]
}

func potionHealTarget(b *Battle, side Side) *Unit {
	var target *Unit
	for _, u := range b.living(side) {
		if u.HP >= u.MaxHP {
			continue
		}
		if target == nil || u.HP < target.HP || (u.HP == target.HP && u.Lane < target.Lane) {
			target = u
		}
	}
	return target
}

func potionCleanseCandidates(b *Battle, side Side) []*Unit {
	var out []*Unit
	for _, u := range b.living(side) {
		for _, s := range u.Statuses {
			if isNegativeStatus(s.ID) {
				out = append(out, u)
				break
			}
		}
	}
	return out
}

// usePotion: heal = 30% MaxHP to lowest-HP ally; energy = +1 AP this turn;
// cleanse = drop 1 debuff from a random debuffed ally. A potion with no valid
// effect is rejected and stays in the tray.
func (b *Battle) usePotion(a Action) error {
	set := b.potions(b.Active)
	if !set[a.PotionID] {
		return fmt.Errorf("potion %s not available", a.PotionID)
	}
	switch a.PotionID {
	case PotionHeal:
		t := potionHealTarget(b, b.Active)
		if t == nil {
			return fmt.Errorf("potion_heal: all allies at full HP")
		}
		amt := (t.MaxHP*potionHealPct + 50) / 100
		if amt < 1 {
			amt = 1
		}
		b.healUnit(nil, t, amt)
	case PotionEnergy:
		b.player(b.Active).Energy++
	case PotionCleanse:
		cs := potionCleanseCandidates(b, b.Active)
		if len(cs) == 0 {
			return fmt.Errorf("potion_cleanse: no debuffs on allies")
		}
		u := cs[b.rng.Intn(len(cs))]
		for i, s := range u.Statuses {
			if isNegativeStatus(s.ID) {
				u.Statuses = append(u.Statuses[:i], u.Statuses[i+1:]...)
				b.emit(CombatEvent{Kind: "status", TargetID: u.ID, Status: s.ID, StatusOp: "clear"})
				break
			}
		}
	default:
		return fmt.Errorf("unknown potion %s", a.PotionID)
	}
	set[a.PotionID] = false
	b.record("potion", &a)
	return nil
}

// aiPotion — AutoPlay/bot use of loadout potions: heal a badly hurt ally, clear
// stun/poison, or buy one more card when the side is out of energy.
func (b *Battle) aiPotion() (Action, bool) {
	side := b.Active
	set := b.potions(side)
	if len(set) == 0 {
		return Action{}, false
	}
	if set[PotionHeal] {
		if t := potionHealTarget(b, side); t != nil && t.HP*100 <= t.MaxHP*40 {
			return Action{Kind: ActionPotion, PotionID: PotionHeal}, true
		}
	}
	if set[PotionCleanse] {
		for _, u := range potionCleanseCandidates(b, side) {
			if u.hasStatus("stun") || u.hasStatus("sleep") || u.statusStacks("poison") >= 2 {
				return Action{Kind: ActionPotion, PotionID: PotionCleanse}, true
			}
		}
	}
	if set[PotionEnergy] && b.player(side).Energy == 0 {
		for _, u := range b.living(side) {
			if u.hasStatus("stun") || u.hasStatus("sleep") {
				continue
			}
			for _, ci := range u.Hand {
				if u.Deck[ci].Cost == 1 && u.Deck[ci].Atk > 0 {
					return Action{Kind: ActionPotion, PotionID: PotionEnergy}, true
				}
			}
		}
	}
	return Action{}, false
}
