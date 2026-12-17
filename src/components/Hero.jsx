import { motion } from 'framer-motion'
import { FileDown, Github, Linkedin } from 'lucide-react'
import { CV_URL, GITHUB_URL, LINKEDIN_URL } from '../links'

const secondary =
  'inline-flex items-center gap-2 px-6 py-3 bg-bgCard/60 backdrop-blur-md border-2 border-borderSubtle text-textMain font-medium rounded-lg hover:border-accentTeal hover:text-accentNavy transition-colors'

export default function Hero() {
  return (
    <motion.section 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: "easeOut" }}
      className="pt-24 pb-12 flex flex-col items-center text-center relative z-10"
    >
      <div className="mb-6 terminal-text text-sm sm:text-base text-textMuted bg-bgCard/60 backdrop-blur-md px-4 py-2 rounded-lg border border-white/50 dark:border-borderSubtle/50 shadow-sm">
        <span className="text-accentTeal">lakhdar@nantes</span>:<span className="text-accentNavy">~$</span> whoami
      </div>
      
      <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-textMain tracking-tight mb-6">
        Lakhdar Mouhieddine <br className="hidden sm:block" /> Bouguerra
      </h1>
      
      <p className="text-lg sm:text-xl text-textMuted max-w-2xl mb-8 leading-relaxed">
        M1 ATAL student (Apprentissage et Traitement Automatique de la Langue) at Nantes Université · UGA &amp; ESI Algiers Alumni · Bridging NLP, Machine Learning and solid systems engineering.
      </p>

      <div className="flex flex-wrap justify-center gap-2 mb-10">
        {['Python', 'NLP', 'Machine Learning', 'Julia', 'C', 'Java', 'React', 'Docker'].map((tech) => (
          <span key={tech} className="px-3 py-1 bg-bgCard/60 backdrop-blur-md border border-borderSubtle/50 shadow-sm rounded-full text-sm text-textMuted font-medium hover:text-accentNavy transition-colors cursor-default">
            {tech}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
        <a href="#projects" className="px-6 py-3 bg-gradient-to-r from-accentNavy to-accentTeal text-white font-medium rounded-lg shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all">
          View Projects
        </a>
        <a href={CV_URL} target="_blank" rel="noreferrer" title="CV (PDF, in French)" className={secondary}>
          <FileDown size={18} /> Download CV
        </a>
        <a href={GITHUB_URL} target="_blank" rel="noreferrer" className={secondary}>
          <Github size={18} /> GitHub
        </a>
        <a href={LINKEDIN_URL} target="_blank" rel="noreferrer" className={secondary}>
          <Linkedin size={18} /> LinkedIn
        </a>
      </div>
    </motion.section>
  )
}
