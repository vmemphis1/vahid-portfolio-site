import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  caseStudies,
  localContent,
  mediaSources,
  providers,
  skillUsage,
  skillsByCategory,
  sortProjects,
  validateContent,
} from '../src';

const mediaRoot = fileURLToPath(new URL('../../../apps/web/public/media/', import.meta.url));

/** The pixel size written in a WebP file's header, for lossy, lossless and extended files. */
function webpSize(path: string): { width: number; height: number } {
  const b = readFileSync(path);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') throw new Error(`${path} is not a WebP file`);
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  throw new Error(`${path} has an unknown WebP chunk "${chunk}"`);
}

const filesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [relative(mediaRoot, join(dir, entry.name)).split('\\').join('/')],
  );

describe('bundled content', () => {
  it('has no validation problems', () => {
    expect(validateContent(localContent)).toEqual([]);
  });

  it('has a media file on disk for every image it references', () => {
    const missing = localContent.projects
      .flatMap((p) => p.media)
      .filter((m) => !existsSync(mediaRoot + m.src))
      .map((m) => m.src);
    expect(missing).toEqual([]);
  });

  it('has every smaller copy of each screenshot, each at the size the content gives', () => {
    const wrong = localContent.projects
      .flatMap((p) => p.media)
      .flatMap((item) => mediaSources(item))
      .flatMap((source) => {
        const path = mediaRoot + source.src;
        if (!existsSync(path)) return [`${source.src} is missing`];
        const { width, height } = webpSize(path);
        // A copy's height is rounded when it is scaled, so allow one pixel either way.
        return width === source.width && Math.abs(height - source.height) <= 1
          ? []
          : [`${source.src} is ${width} by ${height}, not ${source.width} by ${source.height}`];
      });
    expect(wrong).toEqual([]);
  });

  it('keeps no screenshot in the media folder that no project uses', () => {
    const used = new Set(localContent.projects.flatMap((p) => p.media.flatMap((item) => mediaSources(item).map((s) => s.src))));
    const unused = filesUnder(mediaRoot).filter((src) => !used.has(src));
    expect(unused).toEqual([]);
  });

  it('uses every skill in the catalogue at least once', () => {
    const used = new Set(skillUsage(localContent).map((u) => u.skill.id));
    const unused = localContent.skills.filter((s) => !used.has(s.id)).map((s) => s.id);
    expect(unused).toEqual([]);
  });

  it('describes all four providers with strengths, weaknesses and limits', () => {
    expect(providers.map((p) => p.id).sort()).toEqual(['aws', 'cloudflare', 'supabase', 'vercel']);
    for (const p of providers) {
      expect(p.strengths.length).toBeGreaterThan(0);
      expect(p.weaknesses.length).toBeGreaterThan(0);
      expect(p.limits.length).toBeGreaterThan(0);
    }
  });
});

describe('case studies', () => {
  it('only quotes figures that the project’s own write-up gives', () => {
    const untraced = caseStudies.flatMap((study) => {
      const project = localContent.projects.find((p) => p.slug === study.slug);
      if (!project) return [`${study.slug} is not a project`];
      const writeUp = JSON.stringify(project);
      const quoted = [...study.body, ...study.outcomes.map((o) => `${o.value} ${o.label}`)].join(' ');
      const figures = quoted.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
      return figures.filter((figure) => !writeUp.includes(figure)).map((figure) => `${study.slug}: ${figure}`);
    });
    expect(untraced).toEqual([]);
  });
});

describe('validateContent', () => {
  const base = localContent.projects[0];

  it('reports unknown skills, duplicate slugs and bad paths', () => {
    const broken = {
      ...localContent,
      projects: [
        base,
        {
          ...base,
          skills: [{ skillId: 'not-a-skill', evidence: 'x' }],
          media: [{ src: '/abs.webp', alt: 'a', width: 1, height: 1 }],
        },
      ],
    };
    const problems = validateContent(broken);
    expect(problems).toContain('Project "kindred": duplicate slug');
    expect(problems).toContain('Project "kindred": unknown skill "not-a-skill"');
    expect(problems).toContain('Project "kindred": media path "/abs.webp" must be relative');
  });

  it('rejects a demo URL on a project that only runs locally', () => {
    const broken = {
      ...localContent,
      projects: [{ ...base, hosting: { host: 'local' as const, rationale: 'x' }, demoUrl: 'https://example.com' }],
    };
    expect(validateContent(broken)).toContain('Project "kindred": a local project cannot have a demo URL');
  });
});

describe('skill helpers', () => {
  it('groups skills by category in catalogue order and lists projects in sort order', () => {
    const groups = skillsByCategory(skillUsage(localContent));
    expect(groups[0].category).toBe('Languages');
    const python = groups[0].usages.find((u) => u.skill.id === 'python');
    const slugs = python?.projects.map((p) => p.project.slug) ?? [];
    const expected = sortProjects(localContent.projects)
      .filter((p) => p.skills.some((s) => s.skillId === 'python'))
      .map((p) => p.slug);
    expect(slugs).toEqual(expected);
  });
});
