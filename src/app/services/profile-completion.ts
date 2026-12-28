import { User } from '../models/career.models';

export type ProfilePart =
  'headline' | 'location' | 'photo' | 'phone' | 'summary' | 'education' | 'experience' | 'skills' | 'languages' | 'links';

const PARTS: [ProfilePart, (user: User) => unknown][] = [
  ['photo', user => user.photo],
  ['headline', user => user.headline],
  ['location', user => user.location],
  ['phone', user => user.phone],
  ['summary', user => user.summary],
  ['education', user => user.education?.length],
  ['experience', user => user.experience?.length],
  ['skills', user => user.skills.length],
  ['languages', user => user.languages?.length],
  ['links', user => user.links && Object.values(user.links).some(Boolean)]
];

/** The parts of the profile that are still empty. */
export function missingParts(user: User): ProfilePart[] {
  return PARTS.filter(([, value]) => !value(user)).map(([part]) => part);
}

/** Share of the profile that is filled in, from 0 to 100. */
export function profileCompletion(user: User): number {
  return Math.round((1 - missingParts(user).length / PARTS.length) * 100);
}
