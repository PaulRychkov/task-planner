package foods

import (
	"math"
	"sort"
	"strings"
	"unicode"
)

const (
	searchLimit  = 10
	stemCut      = 2
	stemLeast    = 3
	wholeWord    = 1.0
	sameStem     = 0.85
	firstWord    = 0.1
	phraseWeight = 0.4
	longWord     = 5
	commonLeast  = 4
)

var skipped = map[string]bool{
	"с": true, "со": true, "и": true, "из": true, "на": true, "в": true, "по": true, "для": true, "без": true, "г": true,
	"and": true, "with": true, "of": true, "in": true, "the": true, "a": true, "g": true, "nfs": true, "as": true, "to": true, "ns": true,
}

func words(text string) []string {
	text = strings.ReplaceAll(strings.ToLower(text), "ё", "е")
	all := strings.FieldsFunc(text, func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
	out := make([]string, 0, len(all))
	for _, w := range all {
		if !skipped[w] {
			out = append(out, w)
		}
	}
	return out
}

func stem(word string) string {
	r := []rune(word)
	if len(r) <= stemLeast || unicode.IsDigit(r[0]) {
		return word
	}
	return string(r[:max(stemLeast, len(r)-stemCut)])
}

func closeness(a, b string) float64 {
	if a == b {
		return wholeWord
	}
	if latin(a) && latin(b) {
		if singular(a) == singular(b) {
			return sameStem
		}
		return 0
	}
	if !related(a, b) {
		return 0
	}
	sa, sb := stem(a), stem(b)
	if len(sa) > len(sb) {
		sa, sb = sb, sa
		a, b = b, a
	}
	if strings.HasPrefix(b, sa) && len([]rune(sb))-len([]rune(sa)) <= 1 {
		return sameStem
	}
	return 0
}

func latin(word string) bool {
	return strings.IndexFunc(word, func(r rune) bool { return r > unicode.MaxASCII }) < 0
}

func singular(word string) string {
	for _, ending := range []string{"es", "s"} {
		if cut := strings.TrimSuffix(word, ending); cut != word && len(cut) >= stemLeast {
			return strings.TrimSuffix(cut, "e")
		}
	}
	return strings.TrimSuffix(word, "e")
}

func consonants(word string) string {
	return strings.Map(func(r rune) rune {
		if strings.ContainsRune("аеиоуыэюяьъй", r) {
			return -1
		}
		return r
	}, word)
}

func related(a, b string) bool {
	ra, rb := []rune(a), []rune(b)
	if min(len(ra), len(rb)) < longWord {
		return true
	}
	common := 0
	for common < min(len(ra), len(rb)) && ra[common] == rb[common] {
		common++
	}
	return common >= commonLeast || consonants(a) == consonants(b)
}

func match(query, phrase []string) float64 {
	if len(query) == 0 || len(phrase) == 0 {
		return 0
	}
	found := 0.0
	for i, q := range query {
		best := 0.0
		for j, p := range phrase {
			v := closeness(q, p)
			if v > 0 && i == 0 && j == 0 {
				v += firstWord
			}
			best = max(best, v)
		}
		found += best
	}
	covered := found / float64(len(query))
	return covered * covered * (1 - phraseWeight + phraseWeight*min(found/float64(len(phrase)), 1))
}

func cyrillic(query []string) bool {
	for _, w := range query {
		for _, r := range w {
			if unicode.Is(unicode.Cyrillic, r) {
				return true
			}
		}
	}
	return false
}

type Found struct {
	Food
	Match float64 `json:"match"`
}

func Search(text string, limit int) ([]Found, error) {
	c, err := load()
	if err != nil {
		return nil, err
	}
	if i, ok := c.byID[strings.TrimSpace(text)]; ok {
		return []Found{{Food: c.list[i], Match: wholeWord}}, nil
	}
	if limit <= 0 {
		limit = searchLimit
	}
	query := words(text)
	var order []int
	if cyrillic(query) {
		order = c.russian
	} else {
		order = make([]int, len(c.list))
		for i := range order {
			order[i] = i
		}
	}
	type hit struct {
		i     int
		score float64
	}
	first := func(a, b hit) bool {
		x, y := c.list[a.i], c.list[b.i]
		if a.score != b.score {
			return a.score > b.score
		}
		if x.curated != y.curated {
			return x.curated
		}
		return x.size < y.size
	}
	var hits []hit
	for _, i := range order {
		best := 0.0
		for _, phrase := range c.list[i].phrases {
			best = max(best, match(query, phrase))
		}
		if best > 0 {
			hits = append(hits, hit{i, best})
		}
	}
	sort.SliceStable(hits, func(a, b int) bool { return first(hits[a], hits[b]) })
	out := make([]Found, 0, min(limit, len(hits)))
	for _, h := range hits[:min(limit, len(hits))] {
		out = append(out, Found{Food: c.list[h.i], Match: math.Round(min(h.score, wholeWord)*100) / 100})
	}
	return out, nil
}
