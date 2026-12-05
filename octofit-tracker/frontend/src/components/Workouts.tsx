import { getJson } from '../api/client.js';
import { CapabilityCard } from './CapabilityCard.js';

type WorkoutSuggestion = { title: string; focus?: string; minutes?: number; difficulty?: string; reason?: string };

async function loadSuggestions() {
  const email = encodeURIComponent('mona@example.com');
  const response = await getJson<{ suggestions: WorkoutSuggestion[] }>(`/api/workouts/suggestions/${email}`);
  return response.suggestions;
}

export default function Workouts() {
  return <CapabilityCard
    title="Workout suggestions"
    description="Recommend workouts from activity patterns."
    emptyMessage="No workout suggestions available."
    loadItems={loadSuggestions}
    renderItem={(workout) => <>{workout.title}{workout.focus ? ` · ${workout.focus}` : ''}{workout.minutes ? ` · ${workout.minutes} min` : ''}{workout.reason ? ` — ${workout.reason}` : ''}</>}
  />;
}
