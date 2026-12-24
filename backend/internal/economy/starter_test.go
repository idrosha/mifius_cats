package economy

import (
	"strings"
	"testing"
)

func TestGrantStarterKit_RandomCommonTrioNoGear(t *testing.T) {
	p, err := NewPlayerWithStarter("u-smoke")
	if err != nil {
		t.Fatal(err)
	}
	if p.Fish != 300 || p.Scrap != 20 || p.Yarn != 0 || p.Medals != 0 {
		t.Fatalf("currency: fish=%d scrap=%d yarn=%d medals=%d", p.Fish, p.Scrap, p.Yarn, p.Medals)
	}
	if p.Bowls != 3 || p.PvPTickets != 5 {
		t.Fatalf("limits: bowls=%d tickets=%d", p.Bowls, p.PvPTickets)
	}
	if len(p.Cats) != 4 {
		t.Fatalf("cats=%d want 4", len(p.Cats))
	}
	for i, role := range []string{"tank", "fighter", "support"} {
		c := p.Cats[i]
		if c.Role != role || c.Origin != "starter" || c.Level != 1 || c.Rarity != "common" {
			t.Fatalf("cat[%d]=%+v want common starter %s", i, c, role)
		}
		if !strings.HasPrefix(c.TemplateID, "shop_"+role+"_") || c.TemplateID != "shop_"+role+"_"+c.Element {
			t.Fatalf("cat[%d] template=%s element=%s", i, c.TemplateID, c.Element)
		}
		switch c.Element {
		case "fire", "water", "wind":
		default:
			t.Fatalf("cat[%d] element=%s not a shop common element", i, c.Element)
		}
		if c.PendantID != "" || len(c.BowByPart) != 0 {
			t.Fatalf("starter gear must be empty for %s", c.TemplateID)
		}
	}
	if p.Cats[3].TemplateID != "starter_farm_grass" || p.Cats[3].Origin != "farm" {
		t.Fatalf("farm cat=%s origin=%s", p.Cats[3].TemplateID, p.Cats[3].Origin)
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

func TestGrantStarterKit_elementsVaryAcrossAccounts(t *testing.T) {
	orig := StarterRandIntN
	defer func() { StarterRandIntN = orig }()
	seen := map[string]bool{}
	for pick := 0; pick < len(StarterElements); pick++ {
		StarterRandIntN = func(int) int { return pick }
		p, err := NewPlayerWithStarter("u")
		if err != nil {
			t.Fatal(err)
		}
		seen[p.Cats[0].TemplateID] = true
	}
	if len(seen) != len(StarterElements) {
		t.Fatalf("tank templates seen=%v want all %d elements", seen, len(StarterElements))
	}
}
