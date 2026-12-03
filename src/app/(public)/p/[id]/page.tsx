import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getPostById } from "@/features/content/queries";
import { getCardProfiles } from "@/features/profiles/card-profiles";
import { formatCardDate } from "@/features/view-as/excerpt";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { coverUrl } from "@/lib/supabase/public-media-url";

export const metadata: Metadata = { title: "Pavio", robots: { index: false, follow: false } };

// No loading.tsx in this folder: notFound() must answer 404 before streaming starts.
export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const post = await getPostById(id.data);
  if (!post) notFound();
  const author = (await getCardProfiles([post.ownerId])).get(post.ownerId);
  if (!author) notFound();
  const lang = await getInterfaceLanguage();
  const cover = coverUrl(post.coverImagePath);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-16">
      <article className="min-w-0">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- plain lazy img keeps client JS and the optimiser out
          <img src={cover} alt="" decoding="async" className="mb-6 aspect-[16/9] w-full rounded-xl object-cover" />
        ) : null}
        <h1 className="font-heading text-3xl font-semibold break-words">{post.title}</h1>
        <p className="mt-2 text-sm text-text-secondary">
          <Link
            href={`/${encodeURIComponent(author.handle)}`}
            prefetch={false}
            className="inline-flex min-h-11 items-center text-brand-blue underline dark:text-link-on-dark"
          >
            {author.displayName}
          </Link>
          {" · "}
          <time dateTime={post.createdAt}>{formatCardDate(post.createdAt, lang)}</time>
        </p>
        {/* Rendered as text, never as HTML. */}
        <div className="mt-6" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {post.body}
        </div>
      </article>
    </main>
  );
}
