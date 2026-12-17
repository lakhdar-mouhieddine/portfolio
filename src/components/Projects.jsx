import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  TerminalSquare, Network, Cpu, Terminal, Bot, Database, Globe, Activity,
  Gamepad2, FileText, Shuffle, Cloud, Smartphone, Star, X, Maximize2, Lock
} from 'lucide-react'
import SectionHeader from './SectionHeader'
import { EMAIL } from '../links'

const shot = (file) => `${import.meta.env.BASE_URL}screenshots/${file}`

// Main / featured project
const featured = {
  icon: <Smartphone size={24} />,
  name: "Wasla — Phone Trade & Inventory Platform",
  desc: "Full-stack web application built to manage cross-border phone buying & reselling (France → Algeria): inventory tracking, trips, multi-currency sales (EUR / DA), shop debts, and net profit analytics.",
  tech: "React 19 · TypeScript · Fastify · PostgreSQL · Drizzle · Docker",
  highlights: [
    "Stock & sourcing tracker (Vinted, Leboncoin, consignment, investors, WebP photo compression)",
    "Trips France → Algeria with automatic ticket & expense cost-sharing per phone",
    "Multi-role accounts (Admin, Partner, Buyer, Middleman), shop debts, PDF receipts & Excel export"
  ],
  // The repository is private (the app runs a real business): visitors can ask for access.
  privateRepo: true,
  images: ["wasla-dashboard.png", "wasla-stock.png", "wasla-trips.png"]
}

const projects = [
  {
    icon: <FileText size={22} />,
    name: "Text Summarization with Genetic Algorithms",
    desc: "Extractive automatic summarization: sentences scored with TF-IDF and cosine similarity, summary selection optimized by a genetic algorithm. Convergence analysis and LaTeX report.",
    tech: "Julia · NLP · TF-IDF · Genetic Algorithms",
    link: "https://github.com/lakhdar-mouhieddine/text-summarization-ga-julia",
    image: "text-summarization.png"
  },
  {
    icon: <Shuffle size={22} />,
    name: "Set Packing Problem — GRASP",
    desc: "Greedy construction, k-p exchange local search, GRASP and Reactive GRASP metaheuristics for the Set Packing Problem, benchmarked on standard instances.",
    tech: "Julia · Metaheuristics · Optimization",
    link: "https://github.com/lakhdar-mouhieddine/spp-grasp-julia",
    image: "spp-grasp.png"
  },
  {
    icon: <Cloud size={22} />,
    name: "TinyInsta Scalability Benchmark",
    desc: "Load-testing a Flask social app on Google App Engine + Firestore with Locust: concurrency, data volume and fan-out experiments, with reproducible figures.",
    tech: "Python · GCP · Firestore · Locust",
    link: "https://github.com/lakhdar-mouhieddine/tinyinsta-2026",
    image: "tinyinsta.png"
  },
  {
    icon: <Gamepad2 size={22} />,
    name: "Lacuna Board Game",
    desc: "Desktop and online multiplayer board game (Swing animations, WebSocket networking, Minimax AI with Alpha-Beta pruning), built in a team of 6 at UGA. My part: the network module (WebSocket/HTTP, JSON, online lobbies) and the Swing interface, in an MVC architecture.",
    tech: "Java · Swing · WebSockets · AI (Minimax)",
    link: "https://github.com/lakhdar-mouhieddine/Lacuna",
    image: "lacuna.png"
  },
  {
    icon: <Bot size={22} />,
    name: "Sokoban AI Solver",
    desc: "Autonomous AI agent using optimized A* search — zero-allocation BFS heuristic, bipartite matching and advanced deadlock detection.",
    tech: "Java · AI · Algorithms · MVC",
    link: "https://github.com/lakhdar-mouhieddine/Sokoban",
    image: "sokoban.png"
  },
  {
    icon: <Globe size={22} />,
    name: "Educational Ideation Platform",
    desc: "Full-stack collaborative platform with NLP chatbot, Google OAuth2 and REST API. Team of 6.",
    tech: "React · FastAPI · TypeScript · NLP",
    link: "https://github.com/lakhdar-mouhieddine/Educational-Ideation-Platform-for-ESI",
    image: "edu-platform.png"
  },
  {
    icon: <Network size={22} />,
    name: "FTP Server with Load Balancing",
    desc: "Round-Robin load balancing, persistent TCP connections, fork() process pool and fault-tolerant resume downloads. Compiles with zero warnings under gcc -Wall -Wextra.",
    tech: "C · POSIX · Networking · Systems",
    link: "https://github.com/lakhdar-mouhieddine/Transfert-de-fichiers-FTP-",
    image: "ftp.png"
  },
  {
    icon: <Cpu size={22} />,
    name: "ELF/ARM Linker",
    desc: "Custom linker for ELF/ARM binaries — symbol resolution, section merging and relocation handling in pure C.",
    tech: "C · Systems · Low-level · Compilers",
    link: "https://github.com/lakhdar-mouhieddine/ELF-arm-linker",
    image: "elf-linker.png"
  },
  {
    icon: <Terminal size={22} />,
    name: "Mini-Shell UNIX",
    desc: "UNIX shell interpreter with job control, pipelines and POSIX signal handling built from scratch.",
    tech: "C · Unix · Systems · POSIX",
    link: "https://github.com/lakhdar-mouhieddine/Mini-SHELL",
    image: "minishell.png"
  },
  {
    icon: <Database size={22} />,
    name: "Olympic Games Database",
    desc: "Relational database with SQL triggers, Excel data extraction and modular Python architecture.",
    tech: "Python · SQLite · SQL · Data",
    link: "https://github.com/lakhdar-mouhieddine/CEBD",
    image: "cebd.png"
  },
  {
    icon: <Activity size={22} />,
    name: "Medical Practice Manager",
    desc: "Desktop application for managing appointments, consultations and patient records.",
    tech: "Java · JavaFX · OOP",
    link: "https://github.com/lakhdar-mouhieddine/AppMedJAVAFX",
    image: "appmed.png"
  }
]

function Screenshot({ file, alt, onOpen, className = "" }) {
  const [failed, setFailed] = useState(false)
  if (!file || failed) return null
  return (
    <button
      type="button"
      onClick={() => onOpen({ src: shot(file), alt })}
      className={`group/shot relative block w-full overflow-hidden rounded-xl border border-borderSubtle/50 bg-slate-900/5 ${className}`}
      aria-label={`Enlarge screenshot of ${alt}`}
    >
      <img
        src={shot(file)}
        alt={`Screenshot of ${alt}`}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-top transition-transform duration-500 group-hover/shot:scale-[1.03]"
      />
      <span className="absolute top-2 right-2 p-1.5 rounded-md bg-black/50 text-white opacity-0 group-hover/shot:opacity-100 transition-opacity">
        <Maximize2 size={14} />
      </span>
    </button>
  )
}

function Lightbox({ image, onClose }) {
  useEffect(() => {
    if (!image) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [image, onClose])

  return (
    <AnimatePresence>
      {image && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-10 cursor-zoom-out"
        >
          <button onClick={onClose} className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Close">
            <X size={22} />
          </button>
          <motion.img
            initial={{ scale: 0.95 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.95 }}
            src={image.src}
            alt={image.alt}
            className="max-h-full max-w-full rounded-xl shadow-2xl"
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function FeaturedProject({ p, onOpen }) {
  const images = p.images || []
  return (
    <div className="relative mb-10 bg-bgCard/70 backdrop-blur-xl border-2 border-accentTeal/40 rounded-3xl p-6 sm:p-8 shadow-xl shadow-accentTeal/10">
      <span className="absolute -top-3 left-6 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-accentNavy to-accentTeal text-white text-xs font-bold uppercase tracking-wider shadow-md">
        <Star size={12} /> Main Project
      </span>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-start">
        <div className="lg:col-span-2 flex flex-col">
          <div className="flex items-center gap-3 mb-3 mt-2">
            <span className="text-accentNavy bg-bgCard/80 border border-borderSubtle/50 p-2 rounded-md shadow-sm">
              {p.icon || <Smartphone size={24} />}
            </span>
            <h3 className="text-2xl font-extrabold text-textMain leading-tight">{p.name}</h3>
          </div>
          <div className="text-xs font-mono text-accentTeal mb-4">{p.tech}</div>
          <p className="text-textMuted mb-4 leading-relaxed">{p.desc}</p>
          {p.highlights && (
            <ul className="space-y-2 mb-6 text-sm text-textMuted">
              {p.highlights.map((h, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-accentTeal mt-0.5">▹</span>
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}
          {p.privateRepo ? (
            <div className="flex flex-col gap-3">
              <span className="inline-flex items-center gap-1.5 text-sm text-textMuted">
                <Lock size={14} className="text-accentTeal" /> Private repository · code available on request
              </span>
              <a
                href={`mailto:${EMAIL}?subject=${encodeURIComponent(`${p.name}: code access request`)}`}
                className="inline-flex w-fit items-center px-5 py-2.5 bg-gradient-to-r from-accentNavy to-accentTeal text-white text-sm font-medium rounded-lg shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all"
              >
                Request code access
              </a>
            </div>
          ) : p.link && (
            <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center px-5 py-2.5 bg-gradient-to-r from-accentNavy to-accentTeal text-white text-sm font-medium rounded-lg shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all">
              View Source <span className="ml-1 text-lg leading-none">↗</span>
            </a>
          )}
        </div>
        <div className="lg:col-span-3 grid grid-cols-2 gap-3">
          {images.map((img, i) => (
            <Screenshot
              key={img}
              file={img}
              alt={p.name}
              onOpen={onOpen}
              className={i === 0 ? "col-span-2 aspect-video" : "aspect-video"}
            />
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Projects() {
  const [lightbox, setLightbox] = useState(null)

  return (
    <motion.section
      id="projects"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.7 }}
      className="scroll-mt-24"
    >
      <SectionHeader title="Selected Projects" icon={<TerminalSquare size={28} />} />

      {featured && <FeaturedProject p={featured} onOpen={setLightbox} />}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((p, i) => (
          <div key={i} className="group bg-bgCard/60 backdrop-blur-xl border border-borderSubtle/50 rounded-2xl p-5 flex flex-col shadow-sm hover:-translate-y-1 hover:shadow-xl hover:shadow-accentTeal/10 transition-all duration-300">
            <Screenshot file={p.image} alt={p.name} onOpen={setLightbox} className="aspect-video mb-5" />
            <div className="flex items-center gap-3 mb-3">
              <span className="text-accentNavy bg-bgCard/80 border border-borderSubtle/50 p-2 rounded-md shadow-sm">
                {p.icon}
              </span>
              <h3 className="text-lg font-bold text-textMain leading-tight">{p.name}</h3>
            </div>
            <div className="text-xs font-mono text-accentTeal mb-4">
              {p.tech}
            </div>
            <p className="text-sm text-textMuted mb-6 flex-1 leading-relaxed">
              {p.desc}
            </p>
            <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center text-sm font-medium text-accentNavy hover:text-accentTeal transition-colors">
              View Source <span className="ml-1 text-lg leading-none">↗</span>
            </a>
          </div>
        ))}
      </div>

      <Lightbox image={lightbox} onClose={() => setLightbox(null)} />
    </motion.section>
  )
}
