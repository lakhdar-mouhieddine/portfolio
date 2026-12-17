import { motion } from 'framer-motion'
import { GraduationCap } from 'lucide-react'
import SectionHeader from './SectionHeader'

const schools = [
  {
    school: "Nantes Université",
    degree: "Master's in Computer Science, ATAL track (NLP & Machine Learning)",
    date: "2026–Present"
  },
  {
    school: "Université Grenoble Alpes",
    degree: "Bachelor's degree (Licence) in Computer Science",
    date: "2024–2026"
  },
  {
    school: "ESI Algiers, Algeria",
    degree: "Preparatory classes in computer science",
    note: "1st year: 14.45/20, ranked 41 of 302",
    date: "2022–2024"
  },
  {
    school: "High school, Bordj Bou Arréridj, Algeria",
    degree: "Baccalaureate in Mathematics",
    note: "17.95/20, ranked 1st in the province (wilaya)",
    date: "2022"
  }
]

export default function Education() {
  return (
    <motion.section
      id="education"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.7 }}
      className="scroll-mt-24"
    >
      <SectionHeader title="Education" icon={<GraduationCap size={28} />} />
      <div className="lily-panel space-y-6">
        {schools.map((s, i) => (
          <div key={i} className="flex flex-col sm:flex-row gap-2 sm:gap-6 border-l-2 border-borderSubtle pl-4 py-1">
            <div className="shrink-0 sm:w-40 text-sm font-medium text-textMuted mt-1">
              {s.date}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-textMain">{s.school}</h3>
              <p className="text-textMuted mt-1 leading-relaxed">{s.degree}</p>
              {s.note && (
                <p className="mt-2 inline-block text-sm font-medium text-accentNavy bg-accentNavy/5 border border-accentNavy/15 rounded-full px-3 py-0.5">
                  {s.note}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </motion.section>
  )
}
