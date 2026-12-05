import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

type Input = Record<string, unknown>;

function badRequest(message: string) {
  return Object.assign(new Error(message), { status: 400 });
}

function notFound(message: string) {
  return Object.assign(new Error(message), { status: 404 });
}

function asInput(value: unknown): Input {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw badRequest('Request body must be an object');
  }
  return value as Input;
}

function requiredText(value: unknown, field: string) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw badRequest(`${field} is required`);
  }
  return value.trim();
}

function objectId(value: unknown, field: string) {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
    throw badRequest(`${field} must be a valid ID`);
  }
  return new mongoose.Types.ObjectId(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(value: unknown) {
  const input = asInput(value);
  const userId = objectId(input.userId, 'userId');
  const teamId = objectId(input.teamId, 'teamId');
  const type = requiredText(input.type, 'type');
  const minutes = input.minutes;
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw badRequest('minutes must be a positive number');
  }

  const [user, team] = await Promise.all([User.exists({ _id: userId }), Team.exists({ _id: teamId })]);
  if (!user) throw notFound('User not found');
  if (!team) throw notFound('Team not found');

  return Activity.create({ user: userId, team: teamId, type, minutes, points: minutes, occurredAt: new Date() });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(value: unknown) {
  const input = asInput(value);
  const name = requiredText(input.name, 'name');
  const mascot = requiredText(input.mascot, 'mascot');
  const membersInput = input.members ?? [];
  if (!Array.isArray(membersInput)) throw badRequest('members must be an array');
  const memberIds = [...new Set(membersInput.map((member) => objectId(member, 'member ID').toString()))];
  if (memberIds.length > 0) {
    const memberCount = await User.countDocuments({ _id: { $in: memberIds } });
    if (memberCount !== memberIds.length) throw notFound('One or more team members were not found');
  }
  return Team.create({ name, mascot, members: memberIds });
}

export async function getLeaderboard() {
  const teams = await Team.aggregate<{ teamName: string; totalPoints: number }>([
    {
      $lookup: {
        from: Activity.collection.name,
        localField: '_id',
        foreignField: 'team',
        as: 'activities',
      },
    },
    {
      $project: {
        _id: 0,
        teamName: '$name',
        totalPoints: { $sum: '$activities.points' },
      },
    },
    { $sort: { totalPoints: -1, teamName: 1 } },
  ]);
  return teams.map((team, index) => ({ ...team, rank: index + 1 }));
}

function activityFocus(type: string) {
  const normalized = type.toLowerCase();
  if (['run', 'running', 'walk', 'walking', 'cycle', 'cycling', 'swim', 'swimming'].includes(normalized)) return 'endurance';
  if (['strength', 'weights', 'weightlifting'].includes(normalized)) return 'strength';
  if (['yoga', 'stretching', 'mobility'].includes(normalized)) return 'mobility';
  return normalized;
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw notFound('User not found');

  const [recentActivity, workouts] = await Promise.all([
    Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean(),
    Workout.find().lean(),
  ]);
  const goal = user.fitnessGoal.trim().toLowerCase();
  const recentFocus = recentActivity ? activityFocus(recentActivity.type) : undefined;
  const ranked = workouts
    .map((workout) => {
      const focus = workout.focus.trim().toLowerCase();
      const matchesGoal = focus === goal;
      const matchesActivity = focus === recentFocus;
      const reason = matchesGoal
        ? `Recommended for your ${goal} goal${recentActivity ? ` and recent ${recentActivity.type} activity` : ''}.`
        : matchesActivity
          ? `Recommended based on your recent ${recentActivity?.type} activity.`
          : 'Recommended as a general fitness option.';
      return { ...workout, reason, score: matchesGoal ? 0 : matchesActivity ? 1 : 2 };
    })
    .sort((left, right) => left.score - right.score || left.title.localeCompare(right.title))
    .map(({ score: _score, ...workout }) => workout);
  return ranked;
}

export { User };
