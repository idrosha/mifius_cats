package mode

import (
	"fmt"
	"strings"

	"github.com/idrosha/mir_games/battle/internal/content"
	"github.com/idrosha/mir_games/battle/internal/sim"
)

// SquadOpts — 6v6/9v9 extras. Zero value keeps 3v3 behaviour.
// Lanes1/Lanes2: optional per-unit lane (0 = front) from lobby cells; len must match the team.
// HumanTrios1/2: leading trios of a side driven by players (0 = 1); the rest are bots.
type SquadOpts struct {
	Lanes1      []int
	Lanes2      []int
	HumanTrios1 int
	HumanTrios2 int
}

func validTeamSize(n int) bool {
	return n == 3 || n == 6 || n == 9
}

// CreatePvE — FULL-SPEC §8.2. Economy (bowl spend) is outside battle-core; here only stage+team+seed.
// carryAlive (D-039 / §4.1): optional len=3; false = that lane stays dead across Mythmir chapter levels.
// Living lanes always spawn at MaxHP (wave HP restore). nil / empty = all alive.
// teamGear: optional len=3 player armor/weapon bonuses. Enemy HP is never scaled from gear —
// dungeon/raid difficulty comes from player DEF/HP/weapon ATK against a fixed stage baseline.
func CreatePvE(cat *content.Catalog, battleID, stageID string, seed int64, teamTemplateIDs []string, potions []string, carryAlive []bool, teamGear []sim.GearBonus) (*sim.Battle, error) {
	return CreatePvESquad(cat, battleID, stageID, seed, teamTemplateIDs, potions, carryAlive, teamGear, SquadOpts{})
}

// CreatePvESquad — CreatePvE for 3, 6 or 9 heroes. With 6/9 the stage's 3 enemies repeat per trio
// (6v6 / 9v9); the stage pitboss stays a single unit with HP × trios.
func CreatePvESquad(cat *content.Catalog, battleID, stageID string, seed int64, teamTemplateIDs []string, potions []string, carryAlive []bool, teamGear []sim.GearBonus, opts SquadOpts) (*sim.Battle, error) {
	stage, ok := cat.Stages[stageID]
	if !ok {
		return nil, fmt.Errorf("unknown stage %s", stageID)
	}
	n := len(teamTemplateIDs)
	if !validTeamSize(n) {
		return nil, fmt.Errorf("CreatePvE team must be 3, 6 or 9")
	}
	if carryAlive != nil && len(carryAlive) != n {
		return nil, fmt.Errorf("CreatePvE carryAlive must be len %d or empty", n)
	}
	if teamGear != nil && len(teamGear) != n {
		return nil, fmt.Errorf("CreatePvE teamGear must be len %d or empty", n)
	}
	p1, err := spawnStarters(cat, teamTemplateIDs, "p1", carryAlive, teamGear)
	if err != nil {
		return nil, err
	}
	if err := applyLanes(p1, opts.Lanes1); err != nil {
		return nil, err
	}
	aliveN := 0
	for _, u := range p1 {
		if u.CarryAlive == nil || *u.CarryAlive {
			aliveN++
		}
	}
	if aliveN == 0 {
		return nil, fmt.Errorf("CreatePvE: no living heroes for chapter wave (D-039)")
	}
	p2, err := spawnStageEnemies(stage, n/3)
	if err != nil {
		return nil, err
	}
	return sim.NewBattle(sim.CreateParams{
		BattleID:     battleID,
		Mode:         sim.ModePvE,
		Seed:         seed,
		StageID:      stageID,
		P1Team:       p1,
		P2Team:       p2,
		PotionsP1:    potions,
		HumanTriosP1: opts.HumanTrios1,
	})
}

// CreatePvP — FULL-SPEC §8.2. Same combat core as PvE; both sides human-driven (no AI injection).
// teamGear1/teamGear2: optional PvP-lane armor/weapons (shop gear). Same length rules as CreatePvE.
// humanP2: live MM duel — P2 is human; scripted AdvancePvEBots skipped (D-061). turnTimerSec>0 arms per-turn deadline.
func CreatePvP(cat *content.Catalog, battleID, matchID string, seed int64, team1, team2 []string, potions1, potions2 []string, teamGear1, teamGear2 []sim.GearBonus, humanP2 bool, turnTimerSec int) (*sim.Battle, error) {
	return CreatePvPSquad(cat, battleID, matchID, seed, team1, team2, potions1, potions2, teamGear1, teamGear2, humanP2, turnTimerSec, SquadOpts{})
}

// CreatePvPSquad — CreatePvP for 3v3, 6v6 or 9v9 (both teams the same size).
func CreatePvPSquad(cat *content.Catalog, battleID, matchID string, seed int64, team1, team2 []string, potions1, potions2 []string, teamGear1, teamGear2 []sim.GearBonus, humanP2 bool, turnTimerSec int, opts SquadOpts) (*sim.Battle, error) {
	n := len(team1)
	if !validTeamSize(n) || len(team2) != n {
		return nil, fmt.Errorf("CreatePvP teams must be 3v3, 6v6 or 9v9")
	}
	if teamGear1 != nil && len(teamGear1) != n {
		return nil, fmt.Errorf("CreatePvP teamGear1 must be len %d or empty", n)
	}
	if teamGear2 != nil && len(teamGear2) != n {
		return nil, fmt.Errorf("CreatePvP teamGear2 must be len %d or empty", n)
	}
	p1, err := spawnStarters(cat, team1, "p1", nil, teamGear1)
	if err != nil {
		return nil, err
	}
	p2, err := spawnStarters(cat, team2, "p2", nil, teamGear2)
	if err != nil {
		return nil, err
	}
	if err := applyLanes(p1, opts.Lanes1); err != nil {
		return nil, err
	}
	if err := applyLanes(p2, opts.Lanes2); err != nil {
		return nil, err
	}
	return sim.NewBattle(sim.CreateParams{
		BattleID:     battleID,
		Mode:         sim.ModePvP,
		Seed:         seed,
		MatchID:      matchID,
		P1Team:       p1,
		P2Team:       p2,
		PotionsP1:    potions1,
		PotionsP2:    potions2,
		P2Human:      humanP2,
		TurnTimerSec: turnTimerSec,
		HumanTriosP1: opts.HumanTrios1,
		HumanTriosP2: opts.HumanTrios2,
	})
}

func applyLanes(team []sim.SpawnUnit, lanes []int) error {
	if len(lanes) == 0 {
		return nil
	}
	if len(lanes) != len(team) {
		return fmt.Errorf("lanes must be len %d or empty", len(team))
	}
	for i := range team {
		if lanes[i] < 0 || lanes[i] > 2 {
			return fmt.Errorf("lane %d out of range", lanes[i])
		}
		lane := lanes[i]
		team[i].Lane = &lane
	}
	return nil
}

func spawnStarters(cat *content.Catalog, ids []string, prefix string, carryAlive []bool, teamGear []sim.GearBonus) ([]sim.SpawnUnit, error) {
	out := make([]sim.SpawnUnit, 0, len(ids))
	for i, id := range ids {
		t, ok := cat.Starters[id]
		if !ok {
			return nil, fmt.Errorf("unknown template %s", id)
		}
		deck, err := cat.DeckForStarter(id)
		if err != nil {
			return nil, err
		}
		parts := map[string]content.PartDef{}
		for slot, pid := range t.Parts {
			parts[slot] = cat.Parts[pid]
		}
		su := sim.SpawnUnit{
			ID:           fmt.Sprintf("%s_%d_%s", prefix, i, id),
			Template:     t,
			Deck:         deck,
			Parts:        parts,
			ClassPassive: true, // D-136: cat class passives; chance from Gear.Rank
		}
		if teamGear != nil {
			su.Gear = teamGear[i]
		}
		if carryAlive != nil {
			alive := carryAlive[i]
			su.CarryAlive = &alive
		}
		out = append(out, su)
	}
	return out, nil
}

// spawnStageEnemies — stage enemyTeam once per trio. Extra trios repeat the soldiers; the pitboss
// lane there is a dead empty_lane spacer, and the one pitboss gets HP × trios.
func spawnStageEnemies(stage content.StageDef, trios int) ([]sim.SpawnUnit, error) {
	if len(stage.EnemyTeam) != 3 {
		return nil, fmt.Errorf("stage %s enemyTeam must be 3", stage.StageID)
	}
	if trios < 1 {
		trios = 1
	}
	out := make([]sim.SpawnUnit, 0, 3*trios)
	for trio := 0; trio < trios; trio++ {
		for lane, t := range stage.EnemyTeam {
			if n := len(t.Deck); n < 4 || n > 6 {
				return nil, fmt.Errorf("enemy %s deck must be 4–6, got %d", t.TemplateID, n)
			}
			pitboss := strings.Contains(t.TemplateID, "pitboss")
			if pitboss && trio == 0 && trios > 1 {
				t.BaseStats.HP *= trios
			}
			if pitboss && trio > 0 {
				t.TemplateID = fmt.Sprintf("bot_empty_lane_squad_%d_%d", trio, lane)
			}
			su := sim.SpawnUnit{
				ID:       fmt.Sprintf("bot_%d_%s", trio*3+lane, t.TemplateID),
				Template: t,
				Deck:     t.Deck,
				Parts:    nil,
			}
			// D-042/D-051: empty_lane placeholders keep 3v3 slots but spawn dead (solo boss front).
			if strings.Contains(t.TemplateID, "empty_lane") {
				dead := false
				su.CarryAlive = &dead
			}
			out = append(out, su)
		}
	}
	return out, nil
}
