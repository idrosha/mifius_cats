//go:build ignore

// Retune Mythmir chapters 6–10 and New Year event 11–15 (D-168).
// Each stage keeps its own ids/names/elements; enemy numbers come from the source
// chapter 1–5 wave with the same layout, scaled per chapter:
//   hp  → baseStats.hp, card shield, heal amounts
//   atk → baseStats.atk, card atk
// Factors are the AutoPlay gate in battle/mythmir_ch6_15_test.go: every shop
// tank·DPS·support squad (no gear, potion tray, deaths carry) clears the chapter.
// Run from repo root: go run scripts/retune_mythmir_ch6_15.go
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strconv"
)

var factors = map[int][2]float64{
	1: {0.7, 0.9},
	2: {0.5, 0.55},
	3: {0.5, 0.55},
	4: {0.5, 0.75},
	5: {0.6, 0.8},
}

// Pitboss wave overrides (f3) where wind tank + mage still lost on some seeds.
var bossFactors = map[int][2]float64{
	1: {0.65, 0.85},
	4: {0.45, 0.6},
}

func main() {
	root := filepath.Join("content", "stages")
	for ch := 6; ch <= 15; ch++ {
		src := ch - 5
		if ch > 10 {
			src = ch - 10
		}
		for f := 1; f <= 3; f++ {
			fh, fa := factors[src][0], factors[src][1]
			if bf, ok := bossFactors[src]; ok && f == 3 {
				fh, fa = bf[0], bf[1]
			}
			sPath := filepath.Join(root, fmt.Sprintf("mythmir_%d_f%d.json", src, f))
			tPath := filepath.Join(root, fmt.Sprintf("mythmir_%d_f%d.json", ch, f))
			s := load(sPath)
			t := load(tPath)
			sTeam := s.get("enemyTeam").arr
			tTeam := t.get("enemyTeam").arr
			if len(sTeam) != len(tTeam) {
				panic(tPath + ": enemyTeam size differs from source")
			}
			var hps []string
			for i := range tTeam {
				su, tu := sTeam[i], tTeam[i]
				sb, tb := su.get("baseStats"), tu.get("baseStats")
				tb.setInt("hp", scale(sb.getInt("hp"), fh))
				tb.setInt("atk", scale(sb.getInt("atk"), fa))
				hps = append(hps, strconv.Itoa(tb.getInt("hp")))
				sd, td := su.get("deck").arr, tu.get("deck").arr
				if len(sd) != len(td) {
					panic(fmt.Sprintf("%s lane %d: deck size differs from source", tPath, i))
				}
				for k := range td {
					sc, tc := sd[k], td[k]
					tc.setInt("atk", scale(sc.getInt("atk"), fa))
					tc.setInt("shield", scale(sc.getInt("shield"), fh))
					sOps, tOps := sc.get("effectOps"), tc.get("effectOps")
					if sOps == nil || tOps == nil {
						continue
					}
					if len(sOps.arr) != len(tOps.arr) {
						panic(fmt.Sprintf("%s lane %d card %d: effectOps differ from source", tPath, i, k))
					}
					for oi, op := range tOps.arr {
						if op.getString("op") == "heal" {
							op.setInt("amount", scale(sOps.arr[oi].getInt("amount"), fh))
						}
					}
				}
			}
			save(tPath, t)
			fmt.Printf("mythmir_%d_f%d hp=%v\n", ch, f, hps)
		}
	}
}

func scale(v int, f float64) int {
	if v <= 0 {
		return v
	}
	n := int(math.Floor(float64(v)*f + 0.5))
	if n < 1 {
		n = 1
	}
	return n
}

// Ordered JSON so rewritten stage files keep their key order.
type node struct {
	keys []string
	obj  map[string]*node
	arr  []*node
	raw  json.RawMessage
	kind byte // '{' '[' or 0 for scalars
}

func (n *node) get(k string) *node {
	if n == nil || n.obj == nil {
		return nil
	}
	return n.obj[k]
}

func (n *node) getInt(k string) int {
	c := n.get(k)
	if c == nil {
		return 0
	}
	v, _ := strconv.ParseFloat(string(c.raw), 64)
	return int(v)
}

func (n *node) getString(k string) string {
	c := n.get(k)
	if c == nil {
		return ""
	}
	var s string
	_ = json.Unmarshal(c.raw, &s)
	return s
}

func (n *node) setInt(k string, v int) {
	c := n.get(k)
	if c == nil {
		return
	}
	c.raw = json.RawMessage(strconv.Itoa(v))
}

func parse(dec *json.Decoder) *node {
	tok, err := dec.Token()
	if err != nil {
		panic(err)
	}
	switch d := tok.(type) {
	case json.Delim:
		if d == '{' {
			n := &node{kind: '{', obj: map[string]*node{}}
			for dec.More() {
				kt, _ := dec.Token()
				k := kt.(string)
				n.keys = append(n.keys, k)
				n.obj[k] = parse(dec)
			}
			dec.Token()
			return n
		}
		n := &node{kind: '['}
		for dec.More() {
			n.arr = append(n.arr, parse(dec))
		}
		dec.Token()
		return n
	default:
		b := marshal(d)
		if num, ok := tok.(json.Number); ok {
			b = []byte(num.String())
		}
		return &node{raw: b}
	}
}

func marshal(v any) []byte {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(v)
	return bytes.TrimRight(buf.Bytes(), "\n")
}

func load(path string) *node {
	b, err := os.ReadFile(path)
	if err != nil {
		panic(err)
	}
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.UseNumber()
	return parse(dec)
}

func write(buf *bytes.Buffer, n *node, ind string) {
	switch n.kind {
	case '{':
		if len(n.keys) == 0 {
			buf.WriteString("{}")
			return
		}
		buf.WriteString("{\n")
		for i, k := range n.keys {
			kb := marshal(k)
			buf.WriteString(ind + "  ")
			buf.Write(kb)
			buf.WriteString(": ")
			write(buf, n.obj[k], ind+"  ")
			if i < len(n.keys)-1 {
				buf.WriteByte(',')
			}
			buf.WriteByte('\n')
		}
		buf.WriteString(ind + "}")
	case '[':
		if len(n.arr) == 0 {
			buf.WriteString("[]")
			return
		}
		buf.WriteString("[\n")
		for i, c := range n.arr {
			buf.WriteString(ind + "  ")
			write(buf, c, ind+"  ")
			if i < len(n.arr)-1 {
				buf.WriteByte(',')
			}
			buf.WriteByte('\n')
		}
		buf.WriteString(ind + "]")
	default:
		buf.Write(n.raw)
	}
}

func save(path string, n *node) {
	var buf bytes.Buffer
	write(&buf, n, "")
	buf.WriteByte('\n')
	if err := os.WriteFile(path, buf.Bytes(), 0o644); err != nil {
		panic(err)
	}
}
