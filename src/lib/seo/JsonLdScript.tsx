import { jsonLdString } from './jsonld';

/** One `<script type="application/ld+json">` block. */
export function JsonLd({ data }: Readonly<{ data: Record<string, unknown> }>) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />;
}
