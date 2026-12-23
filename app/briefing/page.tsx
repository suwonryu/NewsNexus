import { redirect } from 'next/navigation';
import { getKoreaIsoDateWithOffset } from '../../src/lib/koreaDate';
import { getHomeData } from '../../src/services/home';

export const dynamic = 'force-dynamic';

export default async function BriefingIndexPage() {
  const home = await getHomeData(false);
  redirect(`/briefing/${home.latestReadyBriefing?.date ?? getKoreaIsoDateWithOffset(1)}`);
}
