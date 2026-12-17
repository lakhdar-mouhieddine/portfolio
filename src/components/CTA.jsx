import { motion } from 'framer-motion'
import { Send, FileDown, Github, Linkedin } from 'lucide-react'
import { CV_FR_URL, CV_URL, EMAIL, GITHUB_URL, LINKEDIN_URL } from '../links'

const ghost =
  'inline-flex items-center justify-center gap-2 px-6 py-3 bg-transparent border-2 border-white/20 text-white font-medium rounded-lg hover:bg-white/10 transition-colors'

export default function CTA() {
  return (
    <motion.section 
      id="contact"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.7 }}
      className="scroll-mt-24 bg-[#0369A1] dark:bg-slate-900 rounded-3xl p-10 sm:p-16 text-center shadow-lg transition-colors border border-transparent dark:border-slate-800 lily:bg-gradient-to-br lily:from-[#4a0d33] lily:via-[#2a0a24] lily:to-[#160a1f] lily:border-borderSubtle"
    >
      <div className="flex justify-center mb-6">
        <div className="bg-white/20 p-4 rounded-2xl backdrop-blur-sm shadow-inner">
          <Send size={36} className="text-white" />
        </div>
      </div>
      <h2 className="text-3xl sm:text-4xl font-bold text-white mb-4">Let's build something awesome.</h2>
      <p className="text-sky-100/90 lily:text-pink-100/90 text-lg mb-10 max-w-lg mx-auto">
        I am an M1 ATAL student at Nantes Université, open to internships and opportunities in NLP, Machine Learning and software engineering. Let's talk.
      </p>
      
      <div className="flex flex-col sm:flex-row sm:flex-wrap justify-center gap-4">
        <a href={`mailto:${EMAIL}`} className="px-6 py-3 bg-white text-accentNavy font-bold rounded-lg hover:bg-gray-100 transition-colors shadow-sm">
          Send an email
        </a>
        <a href={LINKEDIN_URL} target="_blank" rel="noreferrer" className={ghost}>
          <Linkedin size={18} /> LinkedIn
        </a>
        <span className="flex">
          <a href={CV_URL} target="_blank" rel="noreferrer" title="CV in English (PDF)" className={`${ghost} flex-1 rounded-r-none`}>
            <FileDown size={18} /> Download CV
          </a>
          <a href={CV_FR_URL} target="_blank" rel="noreferrer" title="CV en français (PDF)" aria-label="CV en français (PDF)" lang="fr" className={`${ghost} px-4 rounded-l-none border-l-0`}>
            FR
          </a>
        </span>
        <a href={GITHUB_URL} target="_blank" rel="noreferrer" className={ghost}>
          <Github size={18} /> View GitHub
        </a>
      </div>
    </motion.section>
  )
}
