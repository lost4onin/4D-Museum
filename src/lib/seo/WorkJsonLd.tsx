import type { Exhibit } from '@/content/types';
import { workLd } from './jsonld';
import { JsonLd } from './JsonLdScript';

/** The `CreativeWork` JSON-LD of one work: mount it next to the breadcrumb on `/visite/[id]`. */
export function WorkJsonLd({ exhibit }: Readonly<{ exhibit: Exhibit }>) {
  return <JsonLd data={workLd(exhibit)} />;
}
