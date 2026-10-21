import Image from "next/image";
import type { Lang } from "@/content/copy";
import { CLUSTERS, type Post } from "@/content/blog/posts";
import { formatDate } from "@/lib/blog";

export default function PostCard({ post, lang }: { post: Post; lang: Lang }) {
  return (
    <article className="post-card">
      <a className="post-card__link" href={`/${lang}/blog/${post.slug}`}>
        <span className="post-card__plate">
          <Image src={post.image.src} alt="" width={post.image.width} height={post.image.height} style={{ objectPosition: post.image.focus }} sizes="(max-width: 760px) 92vw, 30vw" unoptimized />
        </span>
        <span className="post-card__cluster">{CLUSTERS[post.cluster][lang]}</span>
        <h3 className="post-card__title">{post.title[lang]}</h3>
        <span className="post-card__description">{post.description[lang]}</span>
        <time className="post-card__date" dateTime={post.updated ?? post.published}>{formatDate(post.updated ?? post.published, lang)}</time>
      </a>
    </article>
  );
}
