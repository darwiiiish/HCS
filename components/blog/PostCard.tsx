import Image from "next/image";
import type { Lang } from "@/content/copy";
import { CLUSTERS, type Post } from "@/content/blog/posts";
import { BLOG_UI } from "@/content/blog/ui";
import { formatDate } from "@/lib/blog";

type PostCardProps = {
  post: Post;
  lang: Lang;
};

// Each card is a framed plate under an arch, like the landing page's plans.
export default function PostCard({ post, lang }: PostCardProps) {
  const t = BLOG_UI[lang].index;
  const date = post.updated ?? post.published;
  return (
    <article className="post-card">
      <a className="post-card__link" href={`/${lang}/blog/${post.slug}`}>
        <span className="post-card__plate">
          <Image src={post.image.src} alt="" width={post.image.width} height={post.image.height} style={{ objectPosition: post.image.focus, transformOrigin: post.image.focus, "--zoom": post.image.zoom } as React.CSSProperties} sizes="(max-width: 760px) 92vw, 25rem" unoptimized />
        </span>
        <span className="post-card__text">
          <span className="post-card__cluster">{CLUSTERS[post.cluster].name[lang]}</span>
          <h3 className="post-card__title">{post.title[lang]}</h3>
          <span className="post-card__description">{post.description[lang]}</span>
          <span className="post-card__foot">
            <time dateTime={date}>{formatDate(date, lang)}</time>
            <span className="post-card__more">{t.read}</span>
          </span>
        </span>
      </a>
    </article>
  );
}
