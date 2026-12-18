// Renders the two printable CVs into static/cv/ with headless Chrome.
//
//   npm run cv:build
//
// Both languages live here side by side so an update to one is hard to forget
// in the other. The /cv and /about pages read src/lib/content.ts instead: when
// a job, certificate or award changes, edit that file too.
//
// Needs Google Chrome and the Liberation Sans fonts (as any Linux desktop has).
// Set CHROME=/path/to/chrome if it is not in the default place.

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome-stable';
const OUT = fileURLToPath(new URL('../static/cv/', import.meta.url));

const NAME = 'Mikail Thoriq Kariemshah Banowo';
const TITLE = 'AI/ML Engineer · Backend & Full-Stack Developer';
const PLACE = 'Depok, Indonesia';
const BRI = 'Business Continuity Management Group, PT Bank Rakyat Indonesia (Persero) Tbk';
const GDG = 'Google Developer Groups on Campus, Universitas Gunadarma';
const LEPKOM = 'LepKom (Lembaga Pengembangan Komputerisasi), Universitas Gunadarma';

const contact = (region) => [
	[region, '+62 896-8833-7270', 'mikail.thoriq@gmail.com'],
	['linkedin.com/in/mikailthoriq', 'github.com/riqalter', 'mikailthoriq.my.id']
];

const cvs = [
	{
		lang: 'id',
		file: 'mikail-thoriq-banowo-cv.pdf',
		contact: contact('Depok, Jawa Barat, Indonesia'),
		headings: {
			summary: 'Ringkasan Profesional',
			skills: 'Keterampilan Teknis',
			roles: 'Pengalaman Profesional',
			projects: 'Proyek Pilihan',
			education: 'Pendidikan',
			certifications: 'Sertifikasi & Pelatihan',
			awards: 'Penghargaan & Pencapaian',
			languages: 'Bahasa'
		},
		summary:
			'Lulusan Informatika (IPK 3,83/4,00) dengan pengalaman langsung membangun produk AI, layanan backend, ' +
			'dan aplikasi web full-stack. Co-Founder sekaligus Full-Stack Engineer Decklify, produk SaaS berbasis AI ' +
			'yang mengubah prompt, dokumen, dan riset web menjadi materi presentasi; saat ini juga menjalani magang di ' +
			'bidang Technology Resilience & Recovery di Bank Rakyat Indonesia. Menguasai Python dan Go di seluruh ' +
			'siklus machine learning — mulai dari generasi data sintetis berbasis GAN dan computer vision hingga ' +
			'RAG/LLM dan sistem multi-agent — serta membangun platform web end-to-end dengan FastAPI, Node.js, dan ' +
			'Next.js. Bersemangat mengubah riset menjadi perangkat lunak yang andal dan berdampak.',
		skills: [
			['Bahasa Pemrograman', 'Python, Go (Golang), JavaScript, TypeScript, C#'],
			['AI / Machine Learning', 'Machine Learning, Deep Learning, PyTorch, TensorFlow, GAN (WGAN, CWGAN-GP), Computer Vision, OpenCV, YOLO (Ultralytics), Fine-Tuning Model (Unsloth), MLflow'],
			['LLM / Generative AI', 'LLM, RAG, Multi-Agent Systems, Model Context Protocol (MCP), LangChain, LangGraph, Google GenAI SDK, llama.cpp'],
			['Backend', 'FastAPI, Node.js, Perancangan REST API, Redis, Pemrograman Sisi Server'],
			['Frontend / Full-Stack', 'Next.js, React.js, HTML, CSS, Pengembangan Aplikasi Web'],
			['DevOps & Tools', 'Docker, Linux, Git, GitHub Actions, CI/CD, Streamlit']
		],
		roles: [
			{
				title: 'Technology Resilience & Recovery (Magang)',
				period: 'Nov 2026 – Sekarang',
				org: BRI,
				place: 'Jakarta Pusat',
				bullets: [
					'Menjalani magang on-site di Business Continuity Management Group, pada bidang ketahanan dan pemulihan teknologi (Technology Resilience & Recovery).'
				]
			},
			{
				title: 'Co-Founder & Full-Stack Engineer',
				period: 'Mei 2026 – Sekarang',
				org: 'Decklify',
				place: PLACE,
				bullets: [
					'Turut mendirikan Decklify (decklify.id), SaaS berbasis AI yang mengubah prompt, dokumen, dan riset web menjadi materi presentasi yang rapi; meraih pendanaan PKM-K 2026.',
					'Memimpin engineering dan mengelola produk secara end-to-end — dari konsep dan peta jalan hingga peluncuran publik.',
					'Merancang model kredit pay-as-you-go dengan checkout pembayaran yang aman (Pakasir) serta manajemen deck (pustaka, pencarian, regenerasi, dan ekspor).'
				]
			},
			{
				title: 'Machine Learning Associate → Supervisor, Knowledge & Development',
				period: 'Nov 2024 – Nov 2026',
				org: GDG,
				place: PLACE,
				bullets: [
					'Mengajar kelas mingguan Machine Learning & AI untuk komunitas, mencakup RAG, Multi-Agent Systems, dan Model Context Protocol (MCP).',
					'Dipromosikan menjadi Supervisor: memimpin strategi pelatihan, menyusun materi pembelajaran internal, dan mengawasi proyek teknologi Google anggota komunitas.'
				]
			},
			{
				title: 'Laboratory Assistant',
				period: 'Sep 2024 – Sep 2026',
				org: LEPKOM,
				place: PLACE,
				bullets: [
					'Mengajar praktikum Go dan C# tingkat menengah; membimbing mahasiswa dalam debugging dan pemecahan masalah teknis.',
					'Mengevaluasi laporan tugas praktikum dan memberikan umpan balik konstruktif untuk memastikan hasil pembelajaran yang efektif.'
				]
			},
			{
				title: 'Doctoral Research Assistant',
				period: 'Sep 2024 – Okt 2024',
				org: 'Universitas Gunadarma',
				place: PLACE,
				bullets: [
					'Berkolaborasi dengan peneliti doktoral pada studi disertasi (PrediksiProfesi); mengelola, membersihkan, dan menganalisis dataset skala besar untuk prediksi profesi.',
					'Meneliti dan menerapkan teknik penanganan data tidak seimbang — augmentasi, resampling, dan generasi data sintetis berbasis GAN.',
					'Mengevaluasi performa model lintas beberapa metrik (akurasi, stabilitas, efisiensi) untuk mendukung kesimpulan riset.'
				]
			},
			{
				title: 'Practicum Assistant — NVIDIA DGX (High-Performance Computing)',
				period: 'Sep 2023 – Des 2023',
				org: 'Universitas Gunadarma',
				place: PLACE,
				bullets: [
					'Membimbing mahasiswa menggunakan sistem NVIDIA DGX; melakukan debugging kode dan menyelesaikan berbagai kendala perangkat keras maupun lunak di lab komputasi berkinerja tinggi.'
				]
			}
		],
		projects: [
			{
				title: 'PrediksiProfesi',
				link: 'github.com/riqalter/PrediksiProfesi',
				stack: 'Prediksi Profesi · Python · PyTorch · TensorFlow · GAN (WGAN, CWGAN-GP)',
				bullets: [
					'Merancang, melatih, dan mengevaluasi model Wasserstein GAN (WGAN) dan Conditional WGAN-GP untuk menghasilkan data sintetis berkualitas tinggi guna prediksi profesi dengan kelas tidak seimbang (8 kelas).',
					'Merekayasa arsitektur generator/discriminator kustom — residual block, LayerNorm/BatchNorm, dan gradient penalty — untuk pelatihan yang stabil, serta menyetel hyperparameter untuk akurasi dan efisiensi.'
				]
			},
			{
				title: 'Decklify',
				link: 'decklify.id',
				stack: 'Full-Stack · Next.js · React · LLM · RAG',
				bullets: [
					'Membangun platform secara end-to-end: antarmuka Next.js/React yang responsif, API backend, dan pipeline generasi slide berbasis LLM.',
					'Mengimplementasikan ingest dokumen (PDF/DOCX/Markdown) dan pencarian riset web (RAG) untuk mengubah input mentah menjadi slide bernarasi dan berbasis sumber, dilengkapi editor slide bawaan.'
				]
			},
			{
				title: 'Manga Translator & OCR',
				link: 'github.com/AnimaFlow',
				stack: 'Python · PyTorch · Computer Vision · OCR',
				bullets: [
					'Mengembangkan alat penerjemah manga end-to-end yang memadukan OCR teks Jepang dengan penerjemahan otomatis.',
					'Membangun pipeline pelatihan berbasis Kaggle untuk fine-tuning model OCR.'
				]
			}
		],
		education: { period: 'Sep 2022 – Agu 2026', degree: 'Sarjana Informatika (S1) — IPK 3,83 / 4,00' },
		certifications: [
			'Okupasi Ilmuwan Data Madya (Associate Data Scientist) (2026)',
			'Membangun Sistem Machine Learning — Dicoding (2025)',
			'Computer Vision for Industrial Inspection — NVIDIA (2025)',
			'Develop GenAI Apps with Gemini and Streamlit — Dicoding',
			'Pelatihan Machine Learning — ASAH (Dicoding × Accenture) (2026)',
			'Administrasi Linux Server Tingkat Menengah — LepKom Gunadarma (2025)',
			'Pemrograman Go Tingkat Menengah — LepKom Gunadarma (2024)'
		],
		awards: [
			'Finalis — GEMASTIK XVIII, Divisi Penambangan Data (Kemendiktisaintek RI × Telkom University), 2025',
			'Finalis — Arkavidia 9.0 Hackvidia, Institut Teknologi Bandung (ITB), 2025',
			'Finalis — Regression Rumble, Neurontara Data Clash, 2025',
			'Finalis — PIMNAS PKM-K 2026 (Program Kreativitas Mahasiswa – Kewirausahaan), untuk Decklify',
			'Penerima Hibah — P2MW 2024 (Program Pembinaan Mahasiswa Wirausaha)',
			'Juara Harapan (2nd Runner-Up) — KOMPRES 15, Kompetisi Kreativitas Pembuatan Perangkat Lunak Kategori Machine Learning, 2024'
		],
		languages: 'Indonesia (Penutur Asli) · Inggris (Profesional)'
	},
	{
		lang: 'en',
		file: 'mikail-thoriq-banowo-cv-en.pdf',
		contact: contact('Depok, West Java, Indonesia'),
		headings: {
			summary: 'Professional Summary',
			skills: 'Technical Skills',
			roles: 'Professional Experience',
			projects: 'Selected Projects',
			education: 'Education',
			certifications: 'Certifications & Training',
			awards: 'Awards & Achievements',
			languages: 'Languages'
		},
		summary:
			'Informatics graduate (GPA 3.83/4.00) with hands-on experience building AI products, backend services and ' +
			'full-stack web applications. Co-Founder and Full-Stack Engineer of Decklify, an AI SaaS that turns prompts, ' +
			'documents and web research into presentations; currently also interning in Technology Resilience & Recovery ' +
			'at Bank Rakyat Indonesia. Proficient in Python and Go across the whole machine learning cycle — from ' +
			'GAN-based synthetic data generation and computer vision to RAG/LLM and multi-agent systems — and in building ' +
			'end-to-end web platforms with FastAPI, Node.js and Next.js. Passionate about turning research into reliable ' +
			'software that makes an impact.',
		skills: [
			['Programming Languages', 'Python, Go (Golang), JavaScript, TypeScript, C#'],
			['AI / Machine Learning', 'Machine Learning, Deep Learning, PyTorch, TensorFlow, GAN (WGAN, CWGAN-GP), Computer Vision, OpenCV, YOLO (Ultralytics), Model Fine-Tuning (Unsloth), MLflow'],
			['LLM / Generative AI', 'LLM, RAG, Multi-Agent Systems, Model Context Protocol (MCP), LangChain, LangGraph, Google GenAI SDK, llama.cpp'],
			['Backend', 'FastAPI, Node.js, REST API Design, Redis, Server-Side Programming'],
			['Frontend / Full-Stack', 'Next.js, React.js, HTML, CSS, Web Application Development'],
			['DevOps & Tools', 'Docker, Linux, Git, GitHub Actions, CI/CD, Streamlit']
		],
		roles: [
			{
				title: 'Technology Resilience & Recovery (Intern)',
				period: 'Nov 2026 – Present',
				org: BRI,
				place: 'Central Jakarta',
				bullets: [
					'On-site internship in the Business Continuity Management Group, in the area of technology resilience and recovery.'
				]
			},
			{
				title: 'Co-Founder & Full-Stack Engineer',
				period: 'May 2026 – Present',
				org: 'Decklify',
				place: PLACE,
				bullets: [
					'Co-founded Decklify (decklify.id), an AI SaaS that turns prompts, documents and web research into polished presentations; secured PKM-K 2026 funding.',
					'Lead engineering and run the product end to end — from concept and roadmap to public launch.',
					'Designed a pay-as-you-go credit model with secure payment checkout (Pakasir), plus deck management (library, search, regeneration and export).'
				]
			},
			{
				title: 'Machine Learning Associate → Supervisor, Knowledge & Development',
				period: 'Nov 2024 – Nov 2026',
				org: GDG,
				place: PLACE,
				bullets: [
					'Taught weekly Machine Learning & AI classes to the community, covering RAG, Multi-Agent Systems and the Model Context Protocol (MCP).',
					'Promoted to Supervisor: led training strategy, wrote internal learning material and oversaw members’ Google technology projects.'
				]
			},
			{
				title: 'Laboratory Assistant',
				period: 'Sep 2024 – Sep 2026',
				org: LEPKOM,
				place: PLACE,
				bullets: [
					'Taught intermediate Go and C# practicums; coached students through debugging and technical problem-solving.',
					'Graded practicum reports and gave constructive feedback to support effective learning outcomes.'
				]
			},
			{
				title: 'Doctoral Research Assistant',
				period: 'Sep 2024 – Oct 2024',
				org: 'Universitas Gunadarma',
				place: PLACE,
				bullets: [
					'Collaborated with doctoral researchers on a dissertation study (PrediksiProfesi); managed, cleaned and analysed large-scale datasets for profession prediction.',
					'Researched and applied techniques for imbalanced data — augmentation, resampling and GAN-based synthetic data generation.',
					'Evaluated model performance across several metrics (accuracy, stability, efficiency) to support the research conclusions.'
				]
			},
			{
				title: 'Practicum Assistant — NVIDIA DGX (High-Performance Computing)',
				period: 'Sep 2023 – Dec 2023',
				org: 'Universitas Gunadarma',
				place: PLACE,
				bullets: [
					'Guided students in using NVIDIA DGX systems; debugged code and resolved hardware and software issues in the high-performance computing lab.'
				]
			}
		],
		projects: [
			{
				title: 'PrediksiProfesi',
				link: 'github.com/riqalter/PrediksiProfesi',
				stack: 'Profession Prediction · Python · PyTorch · TensorFlow · GAN (WGAN, CWGAN-GP)',
				bullets: [
					'Designed, trained and evaluated Wasserstein GAN (WGAN) and Conditional WGAN-GP models to generate high-quality synthetic data for profession prediction with imbalanced classes (8 classes).',
					'Engineered custom generator/discriminator architectures — residual blocks, LayerNorm/BatchNorm and gradient penalty — for stable training, and tuned hyperparameters for accuracy and efficiency.'
				]
			},
			{
				title: 'Decklify',
				link: 'decklify.id',
				stack: 'Full-Stack · Next.js · React · LLM · RAG',
				bullets: [
					'Built the platform end to end: a responsive Next.js/React interface, the backend API and an LLM-based slide generation pipeline.',
					'Implemented document ingestion (PDF/DOCX/Markdown) and web research retrieval (RAG) to turn raw input into narrated, sourced slides, with a built-in slide editor.'
				]
			},
			{
				title: 'Manga Translator & OCR',
				link: 'github.com/AnimaFlow',
				stack: 'Python · PyTorch · Computer Vision · OCR',
				bullets: [
					'Developed an end-to-end manga translation tool that pairs Japanese OCR with automatic translation.',
					'Built a Kaggle-based training pipeline for fine-tuning the OCR model.'
				]
			}
		],
		education: { period: 'Sep 2022 – Aug 2026', degree: 'Bachelor of Informatics (S1) — GPA 3.83 / 4.00' },
		certifications: [
			'Associate Data Scientist (Okupasi Ilmuwan Data Madya) (2026)',
			'Building a Machine Learning System — Dicoding (2025)',
			'Computer Vision for Industrial Inspection — NVIDIA (2025)',
			'Develop GenAI Apps with Gemini and Streamlit — Dicoding',
			'Machine Learning Training — ASAH (Dicoding × Accenture) (2026)',
			'Intermediate Linux Server Administration — LepKom Gunadarma (2025)',
			'Intermediate Go Programming — LepKom Gunadarma (2024)'
		],
		awards: [
			'Finalist — GEMASTIK XVIII, Data Mining Division (Kemendiktisaintek RI × Telkom University), 2025',
			'Finalist — Arkavidia 9.0 Hackvidia, Institut Teknologi Bandung (ITB), 2025',
			'Finalist — Regression Rumble, Neurontara Data Clash, 2025',
			'Finalist — PIMNAS PKM-K 2026 (Student Creativity Program – Entrepreneurship), for Decklify',
			'Grant Recipient — P2MW 2024 (Student Entrepreneur Development Program)',
			'2nd Runner-Up — KOMPRES 15, Software Creation Creativity Competition, Machine Learning Category, 2024'
		],
		languages: 'Indonesian (Native Speaker) · English (Professional)'
	}
];

const esc = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

/** linkify the bare domains and the address; leave everything else as text */
const link = (text) => {
	if (text.includes('@')) return `<a href="mailto:${text}">${text}</a>`;
	return /^[a-z.]+\.(com|id)(\/|$)/.test(text) ? `<a href="https://${text}">${text}</a>` : esc(text);
};

const bullets = (items) => `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>`;
const row = (left, right) => `<div class="row"><h3>${esc(left)}</h3><span class="meta">${right}</span></div>`;
const section = (heading, body) => `<section><h2>${esc(heading)}</h2>${body}</section>`;

const css = `
	@page { size: A4; margin: 43pt 54pt 40pt; }
	* { box-sizing: border-box; margin: 0; padding: 0; }
	body { font: 10pt/11.5pt 'Liberation Sans', Arial, sans-serif; color: #212121; }
	a { color: inherit; text-decoration: none; }
	header { text-align: center; }
	h1 { font-size: 20pt; line-height: 23pt; letter-spacing: .3pt; color: #17314f; }
	.title { font-size: 10.5pt; line-height: 14pt; font-weight: 700; color: #2e5e8c; }
	.contact { font-size: 9pt; line-height: 11.5pt; color: #5b6470; }
	.contact i { font-style: normal; margin: 0 6pt; }
	h2 {
		margin: 7pt 0 4pt; padding-bottom: 1.5pt; border-bottom: 1pt solid #2e5e8c;
		font-size: 11pt; line-height: 13pt; letter-spacing: 1pt; text-transform: uppercase; color: #17314f;
		break-after: avoid;
	}
	.summary { text-align: justify; }
	.skills p + p { margin-top: 2pt; }
	.skills b { margin-right: 3pt; color: #17314f; }
	article { break-inside: avoid; }
	article + article { margin-top: 5pt; }
	.row { display: flex; justify-content: space-between; gap: 12pt; align-items: baseline; }
	h3 { font-size: 10.5pt; line-height: 12.5pt; }
	.meta { font-size: 9.5pt; color: #5b6470; white-space: nowrap; }
	.org { color: #2e5e8c; }
	.org em { color: #5b6470; font-size: 9.5pt; }
	.stack { font-size: 9.5pt; color: #2e5e8c; }
	ul { list-style: none; margin-top: 1.5pt; }
	li { position: relative; padding-left: 14.5pt; }
	li + li { margin-top: 1.2pt; }
	li::before { content: '•'; position: absolute; left: 5.5pt; color: #2e5e8c; }
`;

const page = (cv) => `<!doctype html>
<html lang="${cv.lang}">
<head><meta charset="utf-8"><title>${NAME} — CV</title><meta name="author" content="${NAME}"><style>${css}</style></head>
<body>
<header>
	<h1>${NAME}</h1>
	<p class="title">${esc(TITLE)}</p>
	${cv.contact.map((line) => `<p class="contact">${line.map(link).join('<i>|</i>')}</p>`).join('')}
</header>
${section(cv.headings.summary, `<p class="summary">${esc(cv.summary)}</p>`)}
${section(
	cv.headings.skills,
	`<div class="skills">${cv.skills.map(([group, items]) => `<p><b>${esc(group)}:</b> ${esc(items)}</p>`).join('')}</div>`
)}
${section(
	cv.headings.roles,
	cv.roles
		.map(
			(role) => `<article>${row(role.title, esc(role.period))}
				<p class="org">${esc(role.org)} <em>&nbsp;·&nbsp; ${esc(role.place)}</em></p>${bullets(role.bullets)}</article>`
		)
		.join('')
)}
${section(
	cv.headings.projects,
	cv.projects
		.map(
			(project) => `<article>${row(project.title, link(project.link))}
				<p class="stack">${esc(project.stack)}</p>${bullets(project.bullets)}</article>`
		)
		.join('')
)}
${section(
	cv.headings.education,
	`<article>${row('Universitas Gunadarma', esc(cv.education.period))}
		<p>${esc(cv.education.degree)} <span class="org"><em>&nbsp;·&nbsp; ${PLACE}</em></span></p></article>`
)}
${section(cv.headings.certifications, bullets(cv.certifications))}
${section(cv.headings.awards, bullets(cv.awards))}
${section(cv.headings.languages, `<p>${esc(cv.languages)}</p>`)}
</body>
</html>`;

const work = mkdtempSync(join(tmpdir(), 'cv-'));
try {
	for (const cv of cvs) {
		const html = join(work, `${cv.lang}.html`);
		const pdf = join(OUT, cv.file);
		const started = Date.now();
		writeFileSync(html, page(cv));
		const run = spawnSync(
			CHROME,
			[
				'--headless=new',
				'--disable-gpu',
				'--no-first-run',
				`--user-data-dir=${join(work, 'profile')}`,
				'--no-pdf-header-footer',
				`--print-to-pdf=${pdf}`,
				pathToFileURL(html).href
			],
			{ encoding: 'utf8', timeout: 60_000 }
		);
		if (run.error) throw run.error;
		// Chrome can exit 0 without writing, which would leave the old file in place
		if (run.status !== 0 || statSync(pdf, { throwIfNoEntry: false })?.mtimeMs < started - 1000) {
			throw new Error(`Chrome did not write ${pdf}:\n${run.stderr}`);
		}
		console.log(`${pdf}  (${Math.round(statSync(pdf).size / 1024)} KB)`);
	}
} finally {
	rmSync(work, { recursive: true, force: true });
}
