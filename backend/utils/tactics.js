const TACTIC_ORDER = [
  { id: 'TA0043', name: 'Reconnaissance', slug: 'reconnaissance' },
  { id: 'TA0042', name: 'Resource Development', slug: 'resource-development' },
  { id: 'TA0001', name: 'Initial Access', slug: 'initial-access' },
  { id: 'TA0002', name: 'Execution', slug: 'execution' },
  { id: 'TA0003', name: 'Persistence', slug: 'persistence' },
  { id: 'TA0004', name: 'Privilege Escalation', slug: 'privilege-escalation' },
  { id: 'TA0005', name: 'Stealth', slug: 'stealth' },
  { id: 'TA0112', name: 'Defense Impairment', slug: 'defense-impairment' },
  { id: 'TA0006', name: 'Credential Access', slug: 'credential-access' },
  { id: 'TA0007', name: 'Discovery', slug: 'discovery' },
  { id: 'TA0008', name: 'Lateral Movement', slug: 'lateral-movement' },
  { id: 'TA0009', name: 'Collection', slug: 'collection' },
  { id: 'TA0011', name: 'Command and Control', slug: 'command-and-control' },
  { id: 'TA0010', name: 'Exfiltration', slug: 'exfiltration' },
  { id: 'TA0040', name: 'Impact', slug: 'impact' },
];

const ID_RANK = new Map(TACTIC_ORDER.map((t, idx) => [t.id, idx]));
const SLUG_RANK = new Map([
  ...TACTIC_ORDER.map((t, idx) => [t.slug, idx]),
  ...TACTIC_ORDER.map((t, idx) => [t.name.toLowerCase(), idx]),
  ['defense-evasion', 6],
  ['defense evasion', 6],
]);

function getTacticRank(tacticIdOrSlug) {
  if (!tacticIdOrSlug) return 999;
  if (ID_RANK.has(tacticIdOrSlug)) return ID_RANK.get(tacticIdOrSlug);
  const key = String(tacticIdOrSlug).toLowerCase().trim();
  if (SLUG_RANK.has(key)) return SLUG_RANK.get(key);
  return 999;
}

module.exports = { TACTIC_ORDER, getTacticRank };
