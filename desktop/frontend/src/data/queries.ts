import { useMemo } from 'react'
import { api } from '../api'
import { useToday } from '../lib/useToday'
import { wellness, type Meal, type Program, type Workout } from '../wellness'
import { applyDayChanges, visibleTasks } from './dayChanges'
import { useResource } from './resource'

export const useTopics = () => useResource('topics', () => api.listTopics(true))

const useEveryTask = () => useResource('tasks', () => api.listTasks())

export function useTasks() {
  const tasks = useEveryTask()
  const data = useMemo(() => tasks.data && visibleTasks(tasks.data), [tasks.data])
  return { ...tasks, data }
}

export function useOccurrences(from: string, to: string) {
  const occurrences = useResource(`occurrences:${from}:${to}`, () => api.listOccurrences(from, to))
  const tasks = useEveryTask()
  const today = useToday()
  const data = useMemo(
    () => occurrences.data && applyDayChanges(occurrences.data, tasks.data ?? [], today),
    [occurrences.data, tasks.data, today],
  )
  return { ...occurrences, data }
}

export const useDays = (from: string, to: string, enabled = true) =>
  useResource(enabled ? `days:${from}:${to}` : null, () => wellness.days(from, to))

export const useSportSummary = (enabled = true) => useResource(enabled ? 'sport-summary' : null, () => wellness.sport())

export const useDayOverview = (date: string, enabled = true) =>
  useResource(enabled ? `overview:${date}` : null, () => wellness.overview(date, date))

export const useGoals = (enabled = true) => useResource(enabled ? 'goals' : null, () => wellness.goals())

export const useBody = (enabled = true) => useResource(enabled ? 'body' : null, () => wellness.body())

export const useWorkoutsOn = (date: string, enabled = true) =>
  useResource(enabled ? `workouts:${date}` : null, () => wellness.list<Workout>('workout', date, date))

export const useMealsOn = (date: string, enabled = true) =>
  useResource(enabled ? `meals:${date}` : null, () => wellness.list<Meal>('meal', date, date))

const DISHES_SHOWN = 60

export const useWorkouts = () => useResource('workouts', () => wellness.list<Workout>('workout'))

export const usePrograms = () => useResource('programs', () => wellness.list<Program>('program'))

export const useExerciseGroups = () => useResource('exercise-groups', () => wellness.exercises())

export const useLoadTypes = () => useResource('load-types', () => wellness.loadTypes())

export const useAllMeals = () => useResource('meals-all', () => wellness.list<Meal>('meal'))

export const useOverview = (from: string, to: string) => useResource(`overview:${from}:${to}`, () => wellness.overview(from, to))

export const useDishes = (order: string, enabled = true) =>
  useResource(enabled ? `dishes:${order}` : null, () => wellness.dishes(order, undefined, DISHES_SHOWN))

export const useNutritionCatalog = () => useResource('nutrition-catalog', () => wellness.catalog())
