package handler

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"

	"github.com/PaulRychkov/task-planner/backend/internal/foods"
	"github.com/PaulRychkov/task-planner/backend/internal/models"
	"github.com/PaulRychkov/task-planner/backend/internal/wellness"
)

const overviewDays = 14

func (h *Handler) WithWellness(svc *wellness.Service) *Handler {
	h.wellness = svc
	return h
}

func (h *Handler) wellnessRoutes(api *gin.RouterGroup) {
	if h.wellness == nil {
		return
	}
	api.GET("/records/:kind", h.listRecords)
	api.POST("/records/:kind", h.saveRecord)
	api.GET("/records/:kind/:id", h.getRecord)
	api.PUT("/records/:kind/:id", h.saveRecord)
	api.DELETE("/records/:kind/:id", h.deleteRecord)

	api.GET("/features", h.listFeatures)
	api.PUT("/features/:key", h.switchFeature)
	api.GET("/days", h.daySummaries)

	api.GET("/sport/types", func(c *gin.Context) { c.JSON(http.StatusOK, wellness.LoadTypes) })
	api.GET("/sport/summary", h.sportSummary)
	api.GET("/sport/exercises", h.exercises)
	api.POST("/sport/measured", h.measuredWorkout)

	api.GET("/nutrition/catalog", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"nutrients": wellness.Nutrients, "orders": wellness.DishOrders, "source": foods.Source})
	})
	api.GET("/nutrition/overview", h.nutritionOverview)
	api.GET("/nutrition/dishes", h.dishes)
	api.GET("/nutrition/foods", h.foods)
	api.POST("/nutrition/meals/:id/verdict", h.judgePortions)

	api.GET("/body", h.body)
	api.GET("/goals", h.goals)
}

func (h *Handler) answer(c *gin.Context, v any, err error) {
	if err != nil {
		h.fail(c, err)
		return
	}
	c.JSON(http.StatusOK, v)
}

func queryDate(c *gin.Context, name string) (*models.Date, error) {
	raw := c.Query(name)
	if raw == "" {
		return nil, nil
	}
	d, err := models.ParseDate(raw)
	if err != nil {
		return nil, err
	}
	return &d, nil
}

func (h *Handler) queryPeriod(c *gin.Context) (from, to *models.Date, ok bool) {
	from, errFrom := queryDate(c, "from")
	to, errTo := queryDate(c, "to")
	if errFrom != nil || errTo != nil {
		h.badRequest(c, "from and to must be YYYY-MM-DD")
		return nil, nil, false
	}
	return from, to, true
}

func (h *Handler) requiredPeriod(c *gin.Context, days int) (from, to models.Date, ok bool) {
	since, until, ok := h.queryPeriod(c)
	if !ok {
		return from, to, false
	}
	to = models.DateOf(h.clock.Now().In(h.loc))
	if until != nil {
		to = *until
	}
	from = to.AddDays(1 - days)
	if since != nil {
		from = *since
	}
	return from, to, true
}

func (h *Handler) listRecords(c *gin.Context) {
	from, to, ok := h.queryPeriod(c)
	if !ok {
		return
	}
	limit, _ := strconv.Atoi(c.Query("limit"))
	rows, err := h.wellness.List(c.Request.Context(), c.Param("kind"), wellness.Query{From: from, To: to, Limit: limit})
	h.answer(c, rows, err)
}

func (h *Handler) getRecord(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	r, err := h.wellness.Get(c.Request.Context(), c.Param("kind"), id)
	h.answer(c, r, err)
}

func (h *Handler) saveRecord(c *gin.Context) {
	var in wellness.Input
	if err := c.ShouldBindJSON(&in); err != nil {
		h.badRequest(c, err.Error())
		return
	}
	if raw := c.Param("id"); raw != "" {
		id, err := uuid.Parse(raw)
		if err != nil {
			h.badRequest(c, "invalid uuid in path")
			return
		}
		in.ID = id
	}
	r, err := h.wellness.Save(c.Request.Context(), c.Param("kind"), in)
	h.answer(c, r, err)
}

func (h *Handler) deleteRecord(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	if err := h.wellness.Delete(c.Request.Context(), c.Param("kind"), id); err != nil {
		h.fail(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h *Handler) listFeatures(c *gin.Context) {
	list, err := h.wellness.Features(c.Request.Context())
	h.answer(c, list, err)
}

func (h *Handler) switchFeature(c *gin.Context) {
	var in struct {
		On bool `json:"on"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		h.badRequest(c, err.Error())
		return
	}
	list, err := h.wellness.SwitchFeature(c.Request.Context(), c.Param("key"), in.On)
	h.answer(c, list, err)
}

func (h *Handler) daySummaries(c *gin.Context) {
	from, to, ok := h.requiredPeriod(c, overviewDays)
	if !ok {
		return
	}
	days, err := h.wellness.Days(c.Request.Context(), from, to)
	h.answer(c, days, err)
}

func (h *Handler) sportSummary(c *gin.Context) {
	_, to, ok := h.requiredPeriod(c, 1)
	if !ok {
		return
	}
	out, err := h.wellness.SportSummary(c.Request.Context(), to)
	h.answer(c, out, err)
}

func (h *Handler) exercises(c *gin.Context) {
	out, err := h.wellness.Exercises(c.Request.Context())
	h.answer(c, out, err)
}

func (h *Handler) measuredWorkout(c *gin.Context) {
	var in wellness.MeasuredWorkout
	if err := c.ShouldBindJSON(&in); err != nil {
		h.badRequest(c, err.Error())
		return
	}
	r, err := h.wellness.Measure(c.Request.Context(), in)
	h.answer(c, r, err)
}

func (h *Handler) judgePortions(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var in struct {
		Verdict string `json:"verdict"`
	}
	if err := c.ShouldBindJSON(&in); err != nil {
		h.badRequest(c, err.Error())
		return
	}
	r, err := h.wellness.JudgePortions(c.Request.Context(), id, in.Verdict)
	h.answer(c, r, err)
}

func (h *Handler) nutritionOverview(c *gin.Context) {
	from, to, ok := h.requiredPeriod(c, overviewDays)
	if !ok {
		return
	}
	out, err := h.wellness.Nutrition(c.Request.Context(), from, to)
	h.answer(c, out, err)
}

func (h *Handler) dishes(c *gin.Context) {
	from, to, ok := h.queryPeriod(c)
	if !ok {
		return
	}
	limit, _ := strconv.Atoi(c.Query("limit"))
	out, err := h.wellness.Dishes(c.Request.Context(), c.Query("order"), from, to, limit)
	h.answer(c, out, err)
}

func (h *Handler) foods(c *gin.Context) {
	limit, _ := strconv.Atoi(c.Query("limit"))
	out, err := foods.Search(c.Query("q"), limit)
	h.answer(c, out, err)
}

func (h *Handler) body(c *gin.Context) {
	out, err := h.wellness.Body(c.Request.Context())
	h.answer(c, out, err)
}

func (h *Handler) goals(c *gin.Context) {
	out, err := h.wellness.Goals(c.Request.Context())
	h.answer(c, out, err)
}
