import { emptyLibrary } from './model'
export function samples() {
  const s = emptyLibrary()
  const now = Date.now()
  function clip(
    title: string,
    text: string,
    mins: number,
    source: string,
    pinned = false,
    copies = 1,
    template = false
  ) {
    s.clips.push({
      title,
      text,
      id: String(s.clips.length),
      created: now - mins * 60000,
      recent: now - mins * 60000,
      source,
      pinned,
      copies,
      template,
    })
  }
  clip(
    'Project kickoff notes',
    'Key priorities for the next sprint:\n\n•  Finalize the onboarding flow\n•  Review the API documentation\n•  Prepare assets for the launch\n\nNext sync: Thursday at 10:00 AM',
    2,
    'docs.google.com',
    true,
    4
  )
  clip('React documentation', 'https://react.dev/learn/thinking-in-react', 14, 'react.dev', false, 2)
  clip(
    'Debounce function',
    'function debounce(fn, delay = 300) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), delay);\n  };\n}',
    32,
    'github.com',
    true,
    6
  )
  clip('Design team', 'design@example.com', 55, 'mail.google.com')
  clip('Brand primary color', '#FF6036', 95, 'figma.com', false, 3)
  clip(
    'Meeting follow-up',
    'Thanks for taking the time to meet today. I’ll share the updated timeline and the next steps by Friday.',
    172,
    'mail.google.com',
    false,
    2
  )
  clip(
    'Figma design system',
    'https://www.figma.com/community/design-systems',
    1450,
    'figma.com',
    true,
    8
  )
  clip('Start development server', 'npm run dev -- --host 127.0.0.1', 1480, 'github.com')
  clip(
    'Research excerpt',
    'Good tools shorten the distance between an idea and the first attempt to make it real.',
    1560,
    'Manual entry'
  )
  clip('Support inbox', 'support@example.com', 2700, 'Manual entry')
  clip(
    'Release checklist',
    'Run regression tests\nCheck accessibility\nReview documentation\nTag the release',
    3100,
    'Manual entry'
  )
  clip('Deep violet', '#7055D7', 4650, 'figma.com')
  clip(
    'Quick introduction',
    'Hi {{name}},\n\nI’m {{sender}} from {{team}}. I’d love to hear more about {{project}}.\n\nBest,\n{{sender}}',
    900,
    'Manual entry',
    false,
    2,
    true
  )
  clip(
    'Meeting reminder',
    'Hi {{name}}, just a reminder that we’re meeting on {{date}} at {{time}}.\n\nJoin here: {{link}}',
    2000,
    'Manual entry',
    false,
    1,
    true
  )
  clip(
    'Bug report',
    'Summary: {{issue}}\nSteps: {{steps}}\nExpected: {{expected}}\nActual: {{actual}}',
    3450,
    'Manual entry',
    false,
    4,
    true
  )
  return s
}
