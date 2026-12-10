/* Catálogo padrão de exercícios. Mesmo nome para todo mundo = dá para comparar
 * cargas e disputar o "Rei do …". Apelidos mapeiam variações para o nome padrão. */

export const CATALOG: { name: string; aliases?: string[] }[] = [
  // Peito
  { name: 'Supino reto', aliases: ['supino reto barra', 'supino reto (barra)', 'supino', 'supino barra'] },
  { name: 'Supino reto com halteres', aliases: ['supino reto (halteres)', 'supino halteres'] },
  { name: 'Supino inclinado', aliases: ['supino inclinado barra', 'supino inclinado (barra)'] },
  { name: 'Supino inclinado com halteres', aliases: ['supino inclinado (halteres)'] },
  { name: 'Supino declinado' },
  { name: 'Crucifixo', aliases: ['crucifixo reto', 'crucifixo halteres'] },
  { name: 'Crossover', aliases: ['cross over', 'crossover polia'] },
  { name: 'Peck deck', aliases: ['voador', 'fly'] },
  { name: 'Flexão de braço', aliases: ['flexão', 'flexao', 'flexão de braços'] },
  { name: 'Mergulho nas paralelas', aliases: ['paralelas', 'dips'] },
  // Costas
  { name: 'Puxada frontal', aliases: ['pulldown', 'puxada alta', 'puxada'] },
  { name: 'Barra fixa', aliases: ['pull up', 'pullup', 'barra'] },
  { name: 'Remada curvada', aliases: ['remada curvada barra', 'remada curvada (barra)'] },
  { name: 'Remada baixa', aliases: ['remada sentada', 'remada baixa triângulo'] },
  { name: 'Remada serrote', aliases: ['serrote', 'remada unilateral'] },
  { name: 'Remada cavalinho', aliases: ['cavalinho', 't-bar'] },
  { name: 'Pulldown braço estendido', aliases: ['pullover polia', 'pulldown braços estendidos'] },
  { name: 'Levantamento terra', aliases: ['terra', 'deadlift'] },
  { name: 'Crucifixo inverso', aliases: ['voador inverso', 'peck deck inverso'] },
  // Ombro
  { name: 'Desenvolvimento', aliases: ['desenvolvimento halteres', 'desenvolvimento (halteres)', 'desenvolvimento barra'] },
  { name: 'Desenvolvimento máquina' },
  { name: 'Elevação lateral', aliases: ['elevacao lateral'] },
  { name: 'Elevação frontal' },
  { name: 'Encolhimento', aliases: ['encolhimento de ombros'] },
  { name: 'Face pull' },
  // Braços
  { name: 'Rosca direta', aliases: ['rosca barra', 'rosca direta barra'] },
  { name: 'Rosca alternada' },
  { name: 'Rosca martelo' },
  { name: 'Rosca scott' },
  { name: 'Rosca concentrada' },
  { name: 'Tríceps corda', aliases: ['triceps corda', 'tríceps polia corda'] },
  { name: 'Tríceps pulley', aliases: ['triceps pulley', 'tríceps barra', 'tríceps polia'] },
  { name: 'Tríceps testa', aliases: ['triceps testa'] },
  { name: 'Tríceps francês', aliases: ['triceps frances'] },
  // Pernas
  { name: 'Agachamento livre', aliases: ['agachamento', 'squat', 'agachamento barra'] },
  { name: 'Agachamento smith', aliases: ['smith'] },
  { name: 'Agachamento búlgaro', aliases: ['bulgaro', 'búlgaro'] },
  { name: 'Hack', aliases: ['hack machine', 'agachamento hack'] },
  { name: 'Leg press', aliases: ['leg press 45', 'leg press 45°', 'leg 45', 'legpress', 'leg press horizontal'] },
  { name: 'Cadeira extensora', aliases: ['extensora'] },
  { name: 'Mesa flexora', aliases: ['flexora', 'flexora deitada'] },
  { name: 'Cadeira flexora', aliases: ['flexora sentada'] },
  { name: 'Stiff', aliases: ['stiff barra', 'stiff halteres'] },
  { name: 'Afundo', aliases: ['passada', 'avanço', 'lunge', 'passada ou step-up'] },
  { name: 'Step-up' },
  { name: 'Elevação pélvica', aliases: ['hip thrust', 'elevação pélvica unilateral', 'elevacao pelvica'] },
  { name: 'Cadeira abdutora', aliases: ['abdutora'] },
  { name: 'Cadeira adutora', aliases: ['adutora'] },
  { name: 'Panturrilha em pé', aliases: ['panturrilha', 'gêmeos', 'panturrilha unilateral', 'panturrilha em pe'] },
  { name: 'Panturrilha sentado', aliases: ['panturrilha sentada'] },
  { name: 'Tibial anterior' },
  // Core
  { name: 'Abdominal', aliases: ['abdominal supra', 'crunch'] },
  { name: 'Prancha', aliases: ['prancha frontal'] },
  { name: 'Prancha lateral' },
  { name: 'Abdominal infra', aliases: ['elevação de pernas'] },
]

export function normalizeKey(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[°º()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const INDEX = new Map<string, string>()
for (const e of CATALOG) {
  INDEX.set(normalizeKey(e.name), e.name)
  for (const a of e.aliases ?? []) INDEX.set(normalizeKey(a), e.name)
}

/** Devolve o nome padrão (catálogo ou exercícios criados pelo grupo) ou o nome digitado, limpo. */
export function canonicalExercise(name: string, custom: string[] = []) {
  const k = normalizeKey(name)
  const hit = INDEX.get(k)
  if (hit) return hit
  const c = custom.find((x) => normalizeKey(x) === k)
  if (c) return c
  const clean = name.trim().replace(/\s+/g, ' ')
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}

export function isKnownExercise(name: string, custom: string[] = []) {
  const k = normalizeKey(name)
  return INDEX.has(k) || custom.some((x) => normalizeKey(x) === k)
}

export const CATALOG_NAMES = CATALOG.map((e) => e.name)
