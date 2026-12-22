import { cookies } from 'next/headers';
import { rollout } from '../lib/newsRelease';

export async function showNewsLinks() {
  const stage = process.env.NEWS_READ_STAGE;
  if (stage !== '5' && stage !== '25') return rollout(stage, -1);
  const bucket = (await cookies()).get('news_rollout')?.value;
  return rollout(stage, bucket === undefined ? -1 : Number(bucket));
}
