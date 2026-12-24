package economy

import "testing"

func TestGrantStarterKit_CommonTrioDistinctElementsNoGear(t *testing.T) {
	p, err := NewPlayerWithStarter("u-smoke")
	if err != nil {
		t.Fatal(err)
	}
	if p.Fish != 300 || p.Scrap != 0 || p.Yarn != 0 || p.Medals != 0 {
		t.Fatalf("currency: fish=%d scrap=%d yarn=%d medals=%d", p.Fish, p.Scrap, p.Yarn, p.Medals)
	}
	if p.Bowls != 3 || p.PvPTickets != 5 {
		t.Fatalf("limits: bowls=%d tickets=%d", p.Bowls, p.PvPTickets)
	}
	if len(p.Cats) != 3 {
		t.Fatalf("cats=%d want 3 (no farm-cat)", len(p.Cats))
	}
	elements := map[string]bool{}
	for i, role := range []string{"tank", "fighter", "support"} {
		c := p.Cats[i]
		if c.Role != role || c.Origin != "starter" || c.Level != 1 || c.Rarity != "common" {
			t.Fatalf("cat[%d]=%+v want common starter %s", i, c, role)
		}
		if c.TemplateID != "shop_"+role+"_"+c.Element {
			t.Fatalf("cat[%d] template=%s element=%s", i, c.TemplateID, c.Element)
		}
		switch c.Element {
		case "fire", "water", "wind":
		default:
			t.Fatalf("cat[%d] element=%s not a shop common element", i, c.Element)
		}
		elements[c.Element] = true
		if c.PendantID != "" || len(c.BowByPart) != 0 {
			t.Fatalf("starter gear must be empty for %s", c.TemplateID)
		}
	}
	if len(elements) != 3 {
		t.Fatalf("starter elements=%v want 3 different", elements)
	}
	wantPots := []string{"potion_heal", "potion_energy", "potion_cleanse"}
	if len(p.Potions) != len(wantPots) {
		t.Fatalf("potions=%d want %d", len(p.Potions), len(wantPots))
	}
	for i, s := range p.Potions {
		if s.PotionID != wantPots[i] || s.Count != 1 {
			t.Fatalf("potion[%d]=%s×%d want %s×1", i, s.PotionID, s.Count, wantPots[i])
		}
	}
	if len(p.Presets[0].CatIDs) != 3 {
		t.Fatalf("preset lanes=%d", len(p.Presets[0].CatIDs))
	}
	// Idempotent reject
	if err := GrantStarterKit(p); err == nil {
		t.Fatal("expected already-granted error")
	}
}

func TestGrantStarterKit_elementOrderFollowsPermutation(t *testing.T) {
	orig := StarterElementOrder
	defer func() { StarterElementOrder = orig }()
	StarterElementOrder = func(int) []int { return []int{2, 0, 1} }
	p, err := NewPlayerWithStarter("u")
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"shop_tank_wind", "shop_fighter_fire", "shop_support_water"}
	for i, id := range want {
		if p.Cats[i].TemplateID != id {
			t.Fatalf("cat[%d]=%s want %s", i, p.Cats[i].TemplateID, id)
		}
	}
}
