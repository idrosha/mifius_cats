package economy

import (
	"fmt"
	"math/rand/v2"
)

// Battle-tray potions (§5.1, D-172) — ×1 each on registration.
var StarterPotionIDs = []string{
	"potion_heal",
	"potion_energy",
	"potion_cleanse",
}

const StarterFish = 300

// StarterRoles — tank → fighter → support (§5.1 preset order).
var StarterRoles = []string{"tank", "fighter", "support"}

// StarterElements — shop commons come in fire / water / wind (D-059).
var StarterElements = []string{"fire", "water", "wind"}

// StarterElementOrder returns a permutation of StarterElements indexes; tests may replace it.
var StarterElementOrder = rand.Perm

// GrantStarterKit — атомарно с NewPlayer (§5.1, D-172).
// Обычные танк + боец + саппорт трёх разных стихий, 3 баночки ×1, без gear и farm-cat.
// Клиент не inventорит награды.
func GrantStarterKit(p *Player) error {
	if p == nil {
		return fmt.Errorf("nil player")
	}
	if len(p.Cats) > 0 || len(p.Potions) > 0 {
		return fmt.Errorf("starter kit already granted")
	}

	p.Fish = StarterFish
	p.Scrap = 0
	p.Yarn = 0
	p.Medals = 0
	p.Bowls = 3
	p.PvPTickets = 5
	_ = SeedDungeonKeys(p)

	order := StarterElementOrder(len(StarterElements))
	cats := make([]CatInstance, 0, len(StarterRoles))
	for i, role := range StarterRoles {
		element := StarterElements[order[i]]
		cats = append(cats, CatInstance{
			CatID:      fmt.Sprintf("%s_c%d", p.UserID, i+1),
			TemplateID: fmt.Sprintf("shop_%s_%s", role, element),
			Role:       role,
			Element:    element,
			Level:      1,
			XP:         0,
			Parts:      nil, // parts/cards from the content template
			PendantID:  "",  // no starter gear
			BowByPart:  nil,
			Rarity:     "common",
			Origin:     "starter",
		})
	}
	p.Cats = cats

	// Default preset: lane0 tank → lane1 fighter → lane2 support
	p.Presets[0] = Preset{
		Name:   "starter",
		CatIDs: []string{cats[0].CatID, cats[1].CatID, cats[2].CatID},
	}

	pots := make([]PotionStack, 0, len(StarterPotionIDs))
	for _, id := range StarterPotionIDs {
		pots = append(pots, PotionStack{PotionID: id, Count: 1})
	}
	p.Potions = pots
	return nil
}

// NewPlayerWithStarter — NewPlayer + GrantStarterKit (§5.1 / §8.3).
func NewPlayerWithStarter(userID string) (*Player, error) {
	p := NewPlayer(userID)
	if err := GrantStarterKit(p); err != nil {
		return nil, err
	}
	return p, nil
}
