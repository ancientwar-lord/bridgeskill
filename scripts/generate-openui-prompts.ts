import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRIDGE_SKILL_COMPONENT_NAMES, bridgeSkillLibrary } from '../src/lib/openui.tsx';
import { askAiPromptOptions } from '../src/lib/openuiPrompts/askAi.ts';
import { skillGapPromptOptions } from '../src/lib/openuiPrompts/skillGap.ts';
import { generateRoadmapPromptOptions } from '../src/lib/openuiPrompts/generateRoadmap.ts';
import { quizPromptOptions } from '../src/lib/openuiPrompts/quiz.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = resolve(__dirname, '..');
const OUTPUT_DIR = resolve(ROOT_DIR, 'api', 'generated', 'openui');

const SCHEMA_VERSION = 'v2-bridgeskill-openui';

function sha256(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

function main() {
  mkdirSync(OUTPUT_DIR, { recursive: true });

  const specObj = bridgeSkillLibrary.toJSONSchema();
  const specJson = `${JSON.stringify(specObj, null, 2)}\n`;
  const specFilename = 'bridge-skill.spec.json';
  writeFileSync(resolve(OUTPUT_DIR, specFilename), specJson, 'utf8');

  const modeConfigs = {
    'ask-ai': { file: 'ask-ai.txt', options: askAiPromptOptions },
    'skill-gap': { file: 'skill-gap.txt', options: skillGapPromptOptions },
    'generate-roadmap': { file: 'generate-roadmap.txt', options: generateRoadmapPromptOptions },
    quiz: { file: 'quiz.txt', options: quizPromptOptions },
  } as const;

  const modesManifest: Record<string, { file: string; sha256: string; bytes: number }> = {};

  for (const [modeKey, cfg] of Object.entries(modeConfigs)) {
    const promptText = `${bridgeSkillLibrary.prompt(cfg.options).trim()}\n`;
    writeFileSync(resolve(OUTPUT_DIR, cfg.file), promptText, 'utf8');
    modesManifest[modeKey] = {
      file: cfg.file,
      sha256: sha256(promptText),
      bytes: Buffer.byteLength(promptText, 'utf8'),
    };
  }

  const manifest = {
    schemaVersion: SCHEMA_VERSION,
    root: bridgeSkillLibrary.root,
    components: [...BRIDGE_SKILL_COMPONENT_NAMES],
    spec: {
      file: specFilename,
      sha256: sha256(specJson),
      bytes: Buffer.byteLength(specJson, 'utf8'),
    },
    modes: modesManifest,
  };

  writeFileSync(
    resolve(OUTPUT_DIR, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );

  console.log(`Generated OpenUI spec, 4 mode prompts, and manifest in ${OUTPUT_DIR}`);
}

main();
