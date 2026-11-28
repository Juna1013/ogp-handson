// 記事の各ステップで出力される OGP 画像を article/images/ に書き出す。
// 実行: node scripts/generate-article-images.mjs（リポジトリのルートで実行する）
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import satori from 'satori';
import sharp from 'sharp';
import { fontsFor, stripUnsupportedGlyphs } from '../src/lib/og/fonts.ts';

const OUT_DIR = 'article/images';
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const SITE_NAME = 'OGP Handson Blog';

// Step 2 で使用する、英数字だけを収録したフォント
const LATIN_FONT = fs.readFileSync(
	path.resolve('node_modules/@fontsource/noto-sans-jp/files/noto-sans-jp-latin-700-normal.woff2'),
);
const latinFonts = [{ name: 'Noto Sans JP', data: LATIN_FONT, weight: 700, style: 'normal' }];

const h = React.createElement;

// 記事の card.tsx と同じレイアウト（画像なし）
const layout = (title, description) =>
	h(
		'div',
		{
			style: {
				display: 'flex',
				flexDirection: 'column',
				justifyContent: 'space-between',
				boxSizing: 'border-box',
				width: OG_WIDTH,
				height: OG_HEIGHT,
				padding: 72,
				backgroundColor: '#0f172a',
				color: '#f8fafc',
				borderLeft: '24px solid #38bdf8',
			},
		},
		h(
			'div',
			{ style: { display: 'flex', flexDirection: 'column', gap: 28 } },
			h('div', { style: { fontSize: 64, lineHeight: 1.3, lineClamp: 3 } }, title),
			h('div', { style: { fontSize: 30, lineHeight: 1.6, lineClamp: 2, color: '#cbd5e1' } }, description),
		),
		h('div', { style: { fontSize: 32, color: '#38bdf8' } }, SITE_NAME),
	);

async function render({ title, description, fonts }) {
	const svg = await satori(layout(title, description), { width: OG_WIDTH, height: OG_HEIGHT, fonts });
	return sharp(Buffer.from(svg)).png().toBuffer();
}

// Step 3 以降の描画（記事の card.tsx の renderOgCard 相当）
async function renderWithSlices(input) {
	const title = stripUnsupportedGlyphs(input.title);
	const description = stripUnsupportedGlyphs(input.description);
	return render({ title, description, fonts: fontsFor(title + description + SITE_NAME) });
}

// 記事の各コンテンツ（src/content/posts/*.md の frontmatter）
const posts = {
	'first-post': {
		title: 'はじめての投稿',
		description: 'Astroでブログを作成しました。このサイトの構成を紹介します。',
	},
	'dynamic-ogp': {
		title: 'Astroとsatoriで記事ごとのOGP画像をビルド時に自動生成する方法',
		description: '記事のタイトルと説明文から、SNS共有用の画像を1200×630ピクセルで生成します。画像編集ソフトは使用しません。',
	},
	emoji: {
		title: '文化祭のWebサイトを公開しました🎉',
		description: 'タイトルに絵文字を含む記事の例です。',
	},
};
const homeJa = { title: SITE_NAME, description: '動的OGPのハンズオン用サンプルサイトです。' };

const images = {
	// Step 2: 英数字だけの固定画像
	'step2-home-latin.png': () =>
		render({
			title: SITE_NAME,
			description: 'A sample site for generating Open Graph images at build time.',
			fonts: latinFonts,
		}),
	// Step 3: 日本語に変えただけの状態（◻︎になる）
	'step3-home-tofu.png': () => render({ ...homeJa, fonts: latinFonts }),
	// Step 3: 必要なスライスだけを渡した状態
	'step3-home-japanese.png': () => renderWithSlices(homeJa),
	// Step 3: 絵文字を除去しない場合（◻︎になる）
	'step3-emoji-without-strip.png': () => {
		const { title, description } = posts.emoji;
		return render({ title, description, fonts: fontsFor(title + description + SITE_NAME) });
	},
	// Step 4: 記事ごとの画像
	'step4-first-post.png': () => renderWithSlices(posts['first-post']),
	'step4-dynamic-ogp.png': () => renderWithSlices(posts['dynamic-ogp']),
	'step4-emoji.png': () => renderWithSlices(posts.emoji),
};

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [name, build] of Object.entries(images)) {
	const png = await build();
	fs.writeFileSync(path.join(OUT_DIR, name), png);
	const { width, height } = await sharp(png).metadata();
	console.log(`${path.join(OUT_DIR, name)} (${width}x${height}, ${(png.length / 1024).toFixed(0)}KB)`);
}
