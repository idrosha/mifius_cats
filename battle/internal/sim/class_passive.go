package sim

// Rank passive chance (D-136): rank 1 = 5%, ranks 2–9 +1%, rank 10 = 15%.
func passiveChance(rank int) int {
	if rank < 1 {
		rank = 1
	}
	if rank >= 10 {
		return 15
	}
	return 5 + (rank - 1)
}

func (u *Unit) passiveRank() int {
	if u == nil || u.Rank < 1 {
		return 1
	}
	if u.Rank > 10 {
		return 10
	}
	return u.Rank
}

// Mythic layers open only on a mythic cat (D-150). Rank alone is not enough.
func (u *Unit) layerRank() int {
	if u == nil || !u.Mythic {
		return 1
	}
	return u.passiveRank()
}

func (b *Battle) rollPassive(u *Unit) bool {
	if b == nil || u == nil || !u.ClassPassive || !u.Alive || b.passiveRoller() == nil {
		return false
	}
	return b.passiveRoller().ChancePercent(passiveChance(u.passiveRank()))
}

func (b *Battle) passiveRoller() *RNG {
	if b != nil && b.passiveRng != nil {
		return b.passiveRng
	}
	if b != nil {
		return b.rng
	}
	return nil
}

func (u *Unit) passiveList(kind string) []string {
	if u == nil || !u.ClassPassive {
		return nil
	}
	rank := u.layerRank()
	switch u.Role {
	case "fighter":
		out := []string{"crit"}
		if rank >= 8 {
			out = append(out, "bleed")
		}
		if rank >= 9 {
			out = append(out, "leech")
		}
		return out
	case "assassin":
		if kind == "hurt" && rank >= 9 {
			return []string{"poison"}
		}
		if rank >= 8 {
			return []string{"poison"}
		}
	case "ranger":
		var out []string
		if rank >= 8 {
			out = append(out, "fulldef")
		}
		if rank >= 9 {
			out = append(out, "noshield")
		}
		return out
	case "mage":
		var out []string
		if rank >= 8 {
			out = append(out, "noshield")
		}
		if rank >= 9 {
			out = append(out, "echo")
		}
		return out
	case "support":
		if kind != "heal" {
			return nil
		}
		var out []string
		if rank >= 8 {
			out = append(out, "heal2")
		}
		if rank >= 9 {
			out = append(out, "healall")
		}
		return out
	}
	return nil
}

// takeProc rolls once and, on success, returns the next unlocked passive of this kind.
func (b *Battle) takeProc(u *Unit, kind string) string {
	if u == nil || len(u.passiveList(kind)) == 0 || !b.rollPassive(u) {
		return ""
	}
	list := u.passiveList(kind)
	pick := list[u.PassiveStep%len(list)]
	u.PassiveStep++
	return pick
}

func magicHit(attacker *Unit) bool {
	return attacker != nil && attacker.ClassPassive && attacker.Role == "mage"
}

func (b *Battle) supportCleanseTurn(side Side) {
	for _, u := range b.turnUnits(side) {
		if u.Role != "support" || !u.ClassPassive || u.hasStatus("stun") || u.hasStatus("sleep") {
			continue
		}
		target := u
		if !hasDebuff(u) {
			target = nil
			for _, ally := range b.living(side) {
				if ally.ID != u.ID && hasDebuff(ally) {
					target = ally
					break
				}
			}
		}
		if target == nil || !b.rollPassive(u) {
			continue
		}
		clearOneDebuff(b, target)
	}
}

func hasDebuff(u *Unit) bool {
	if u == nil {
		return false
	}
	for _, s := range u.Statuses {
		if isNegativeStatus(s.ID) {
			return true
		}
	}
	return false
}

func clearOneDebuff(b *Battle, u *Unit) {
	for i, s := range u.Statuses {
		if !isNegativeStatus(s.ID) {
			continue
		}
		u.Statuses = append(u.Statuses[:i], u.Statuses[i+1:]...)
		b.emit(CombatEvent{Kind: "status", TargetID: u.ID, Status: s.ID, StatusOp: "clear"})
		return
	}
}

func (b *Battle) supportHealSplash(actor *Unit, healed *Unit, gained int) {
	if actor == nil || healed == nil || gained <= 0 || actor.Role != "support" || !actor.ClassPassive {
		return
	}
	if b.takeProc(actor, "heal") == "" {
		return
	}
	// Rank 8+: second living ally gets 50%. Rank 9 keeps that and also heals every living ally 30%.
	if actor.layerRank() >= 8 {
		var second *Unit
		for _, ally := range b.living(actor.Side) {
			if ally.ID == healed.ID {
				continue
			}
			if second == nil || ally.HP < second.HP {
				second = ally
			}
		}
		if second != nil {
			b.healUnit(actor, second, gained/2)
		}
	}
	if actor.layerRank() >= 9 {
		amt := gained * 30 / 100
		if amt < 1 {
			amt = 1
		}
		for _, ally := range b.living(actor.Side) {
			b.healUnit(actor, ally, amt)
		}
	}
}

func (b *Battle) healUnit(src, target *Unit, amt int) {
	if target == nil || !target.Alive || amt <= 0 {
		return
	}
	before := target.HP
	target.HP += amt
	if target.HP > target.MaxHP {
		target.HP = target.MaxHP
	}
	gained := target.HP - before
	if gained <= 0 {
		return
	}
	id := ""
	if src != nil {
		id = src.ID
	}
	b.emit(CombatEvent{Kind: "heal", SourceID: id, TargetID: target.ID, Amount: gained})
}
