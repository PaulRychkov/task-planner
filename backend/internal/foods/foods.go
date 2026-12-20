package foods

import (
	"bufio"
	"bytes"
	"compress/gzip"
	_ "embed"
	"fmt"
	"io"
	"math"
	"strconv"
	"strings"
	"sync"
)

const (
	portionSplit = "|"
	basisGrams   = 100
	mayMiss      = 0.15
	Source       = "USDA FNDDS 2017–2018, SR Legacy 2018"
)

//go:embed foods.tsv.gz
var tablePacked []byte

//go:embed ru.tsv
var russian string

type Portion struct {
	Name  string  `json:"name"`
	Grams float64 `json:"grams"`
}

type Food struct {
	ID       string             `json:"id"`
	Name     string             `json:"name"`
	English  string             `json:"english,omitempty"`
	Portions []Portion          `json:"portions,omitempty"`
	Per100   map[string]float64 `json:"per_100"`

	phrases [][]string
	curated bool
	size    int
}

func (f Food) For(grams float64) map[string]float64 {
	out := make(map[string]float64, len(f.Per100))
	for key, v := range f.Per100 {
		out[key] = math.Round(v*grams/basisGrams*1000) / 1000
	}
	return out
}

type catalogue struct {
	list    []Food
	byID    map[string]int
	russian []int
}

var load = sync.OnceValues(read)

func read() (catalogue, error) {
	c := catalogue{byID: map[string]int{}}
	packed, err := gzip.NewReader(bytes.NewReader(tablePacked))
	if err != nil {
		return c, err
	}
	if err := c.readTable(packed); err != nil {
		return c, err
	}
	return c, c.readRussian(strings.NewReader(russian))
}

func (c *catalogue) readTable(r io.Reader) error {
	lines := bufio.NewScanner(r)
	var keys []string
	for lines.Scan() {
		cells := strings.Split(lines.Text(), "\t")
		if keys == nil {
			keys = cells[3:]
			continue
		}
		f := Food{ID: cells[0], Name: cells[1], English: cells[1], Per100: make(map[string]float64, len(keys))}
		for _, p := range strings.Split(cells[2], portionSplit) {
			name, grams, ok := strings.Cut(p, "=")
			if v, err := strconv.ParseFloat(grams, 64); ok && err == nil {
				f.Portions = append(f.Portions, Portion{Name: name, Grams: v})
			}
		}
		for i, cell := range cells[3:] {
			if cell == "" {
				continue
			}
			v, err := strconv.ParseFloat(cell, 64)
			if err != nil {
				return fmt.Errorf("%s, %s: %w", f.ID, keys[i], err)
			}
			f.Per100[keys[i]] = v
		}
		f.phrases, f.size = englishPhrases(f.English), len(words(f.English))
		c.add(f)
	}
	return lines.Err()
}

func (c *catalogue) readRussian(r io.Reader) error {
	lines := bufio.NewScanner(r)
	for lines.Scan() {
		cells := strings.Split(lines.Text(), "\t")
		if len(cells) < 3 {
			return fmt.Errorf("bad line %q", lines.Text())
		}
		phrases := [][]string{words(cells[1])}
		for _, other := range strings.Split(cells[2], ", ") {
			if other != "" {
				phrases = append(phrases, words(other))
			}
		}
		i, known := c.byID[cells[0]]
		if len(cells) > 3 {
			made, err := c.cook(cells[0], cells[3])
			if err != nil {
				return err
			}
			i, known = c.add(made), true
		}
		if !known {
			return fmt.Errorf("unknown food %s %s", cells[0], cells[1])
		}
		c.list[i].Name, c.list[i].phrases, c.list[i].curated = cells[1], append(phrases, c.list[i].phrases...), true
		c.russian = append(c.russian, i)
	}
	return lines.Err()
}

func (c *catalogue) cook(id, recipe string) (Food, error) {
	type part struct {
		food  Food
		share float64
	}
	var parts []part
	grams := 0.0
	for _, p := range strings.Fields(recipe) {
		from, amount, _ := strings.Cut(p, "*")
		share, err := strconv.ParseFloat(amount, 64)
		i, known := c.byID[from]
		if err != nil || !known {
			return Food{}, fmt.Errorf("recipe %s: bad part %q", id, p)
		}
		parts = append(parts, part{c.list[i], share})
		grams += share
	}
	out := Food{ID: id, Per100: map[string]float64{}}
	for key := range parts[0].food.Per100 {
		total, missing := 0.0, 0.0
		for _, p := range parts {
			v, ok := p.food.Per100[key]
			if !ok {
				missing += p.share
			}
			total += v * p.share
		}
		if missing <= grams*mayMiss {
			out.Per100[key] = total / grams
		}
	}
	return out, nil
}

func englishPhrases(name string) [][]string {
	out := [][]string{words(name)}
	head, _, _ := strings.Cut(name, ",")
	if alternatives := strings.Split(head, " or "); len(alternatives) > 1 {
		for _, a := range alternatives {
			out = append(out, words(a))
		}
	}
	return out
}

func (c *catalogue) add(f Food) int {
	c.byID[f.ID] = len(c.list)
	c.list = append(c.list, f)
	return len(c.list) - 1
}

func Get(id string) (Food, bool) {
	c, err := load()
	if err != nil {
		return Food{}, false
	}
	i, ok := c.byID[id]
	if !ok {
		return Food{}, false
	}
	return c.list[i], true
}
