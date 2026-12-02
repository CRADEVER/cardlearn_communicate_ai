import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  return cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12 && s.length <= 260 && /[a-zA-Z]/.test(s))
    .slice(0, 25);
}

function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtu.be')) {
      return u.pathname.replace('/', '').trim() || null;
    }
    if (u.hostname.includes('youtube.com')) {
      return u.searchParams.get('v') || u.pathname.split('/').pop() || null;
    }
  } catch {
    return null;
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string };
    const rawUrl = (body.url ?? '').trim();

    if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
      return NextResponse.json(
        { error: 'Vui lòng nhập đường dẫn http:// hoặc https:// hợp lệ.' },
        { status: 400 }
      );
    }

    const ytId = extractYouTubeVideoId(rawUrl);
    if (ytId) {
      let title = `YouTube Video (${ytId})`;
      try {
        const oembedRes = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`,
          { signal: AbortSignal.timeout(6000) }
        );
        if (oembedRes.ok) {
          const oembed = (await oembedRes.json()) as { title?: string };
          if (oembed.title) title = oembed.title;
        }
      } catch {
        // Bỏ qua nếu oEmbed chậm
      }

      // Thử trích xuất phụ đề tiếng Anh từ trang YouTube
      let sentences: string[] = [];
      try {
        const pageRes = await fetch(`https://www.youtube.com/watch?v=${ytId}`, {
          headers: { 'Accept-Language': 'en-US,en;q=0.9' },
          signal: AbortSignal.timeout(7000),
        });
        if (pageRes.ok) {
          const html = await pageRes.text();
          const captionMatch = html.match(/"baseUrl":"(https:\/\/www\.youtube\.com\/api\/timedtext[^"]+)"/);
          if (captionMatch?.[1]) {
            const captionUrl = captionMatch[1].replace(/\\u0026/g, '&');
            const capRes = await fetch(captionUrl, { signal: AbortSignal.timeout(6000) });
            if (capRes.ok) {
              const xml = await capRes.text();
              const rawTexts = Array.from(xml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)).map((m) =>
                decodeHtmlEntities(m[1]).replace(/<[^>]+>/g, ' ').trim()
              );
              const joined = rawTexts.join(' ');
              sentences = splitIntoSentences(joined);
              if (sentences.length === 0 && rawTexts.length > 0) {
                sentences = rawTexts.filter((t) => t.length > 6).slice(0, 25);
              }
            }
          }
        }
      } catch {
        // Fallback bên dưới nếu YouTube chặn phụ đề tự động
      }

      if (sentences.length === 0) {
        return NextResponse.json(
          {
            error:
              'Video YouTube này không có phụ đề mở sẵn để trích xuất tự động. Hãy thử video có phụ đề tiếng Anh (CC) hoặc dán link bài báo tiếng Anh.',
          },
          { status: 422 }
        );
      }

      return NextResponse.json({
        title,
        sourceType: 'youtube',
        sentences,
      });
    }

    // Nhập bài viết / podcast transcript từ trang web bất kỳ
    const res = await fetch(rawUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CradLearn-Reader/1.0)',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Không tải được trang web (HTTP ${res.status}).` },
        { status: 502 }
      );
    }

    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch?.[1]
      ? decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, ' ').trim()
      : new URL(rawUrl).hostname;

    // Trích xuất đoạn văn <p> sạch
    const paragraphs = Array.from(html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi))
      .map((m) =>
        decodeHtmlEntities(m[1].replace(/<[^>]+>/g, ' '))
          .replace(/\s+/g, ' ')
          .trim()
      )
      .filter((p) => p.length >= 30);

    const sentences = splitIntoSentences(paragraphs.join(' '));
    if (sentences.length === 0) {
      return NextResponse.json(
        { error: 'Không tìm thấy đoạn văn bản tiếng Anh phù hợp trên trang này.' },
        { status: 422 }
      );
    }

    return NextResponse.json({
      title,
      sourceType: 'web',
      sentences,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Lỗi không xác định';
    return NextResponse.json(
      { error: `Không thể nhập nội dung: ${msg}` },
      { status: 500 }
    );
  }
}
