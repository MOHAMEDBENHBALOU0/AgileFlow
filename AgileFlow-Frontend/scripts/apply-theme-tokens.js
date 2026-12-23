const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'src');
const authScreens = new Set([
  'LoginScreen.js',
  'RegisterScreen.js',
  'ForgotPasswordScreen.js',
  'EmailVerificationScreen.js',
  'ResetPasswordScreen.js',
  'AuthLoadingScreen.js',
]);

const replacements = [
  [/placeholderTextColor=(["'])#9CA3AF\1/g, 'placeholderTextColor={colors.placeholder}'],
  [/color=(["'])#2563EB\1/g, 'color={colors.indigo}'],
  [/color=(["'])#5B5FEF\1/g, 'color={colors.indigo}'],
  [/backgroundColor:\s*(['"])#(?:F5F7FB|F8FAFC)\1/g, 'backgroundColor: colors.background'],
  [/backgroundColor:\s*(['"])#(?:FFFFFF|FFF)\1/g, 'backgroundColor: colors.surface'],
  [/backgroundColor:\s*(['"])#(?:F8FAFD|EEF0F6|F3F4F6)\1/g, 'backgroundColor: colors.surfaceMuted'],
  [/backgroundColor:\s*(['"])#(?:EEF0FF|DBEAFE)\1/g, 'backgroundColor: colors.indigoSoft'],
  [/backgroundColor:\s*(['"])#2563EB\1/g, 'backgroundColor: colors.indigo'],
  [/backgroundColor:\s*(['"])#5B5FEF\1/g, 'backgroundColor: colors.indigo'],
  [/backgroundColor:\s*(['"])#FFF6DF\1/g, 'backgroundColor: colors.warningSoft'],
  [/backgroundColor:\s*(['"])#FEF2F2\1/g, 'backgroundColor: colors.dangerSoft'],
  [/backgroundColor:\s*(['"])#E8F7F1\1/g, 'backgroundColor: colors.successSoft'],
  [/borderColor:\s*(['"])#(?:E6EAF2|E5E7EB|D1D5DB|D9DCFF|F3F4F6)\1/g, 'borderColor: colors.border'],
  [/borderBottomColor:\s*(['"])#(?:F3F4F6|E5E7EB|E6EAF2)\1/g, 'borderBottomColor: colors.border'],
  [/color:\s*(['"])#(?:101B3D|111827|17213F|374151)\1/g, 'color: colors.text'],
  [/color:\s*(['"])#(?:24345F|4B5563)\1/g, 'color: colors.navySoft'],
  [/color:\s*(['"])#(?:71809D|6B7280|9CA3AF)\1/g, 'color: colors.textMuted'],
  [/color:\s*(['"])#(?:5B5FEF|2563EB)\1/g, 'color: colors.indigo'],
  [/color:\s*(['"])#(?:B91C1C|DC2626)\1/g, 'color: colors.danger'],
  [/color:\s*(['"])#(?:8B5E14|B7791F)\1/g, 'color: colors.warning'],
  [/color:\s*(['"])#C9D2F6\1/g, 'color: colors.navySoft'],
  [/color:\s*colors\.navy\b/g, 'color: colors.text'],
  [/color=\{colors\.navy\}/g, 'color={colors.text}'],
  [/color:\s*colors\.surface\b/g, 'color: colors.onAccent'],
  [/color=\{colors\.surface\}/g, 'color={colors.onAccent}'],
];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (entry.name.endsWith('.js')) files.push(full);
  }
  return files;
}

function ensureColorsImport(file, content) {
  if (!/\bcolors\./.test(content) || file.endsWith(`${path.sep}theme.js`)) return content;
  const importRe = /import\s*\{([^}]+)\}\s*from\s*(['"][^'"]*theme['"])/;
  const match = content.match(importRe);
  if (match) {
    if (/\bcolors\b/.test(match[1])) return content;
    return content.replace(importRe, `import { colors,${match[1]} } from ${match[2]}`);
  }
  const rel = path.relative(path.dirname(file), path.join(root, 'theme.js')).replace(/\\/g, '/').replace(/\.js$/, '');
  const spec = rel.startsWith('.') ? rel : `./${rel}`;
  return `import { colors } from '${spec}';\n${content}`;
}

for (const file of walk(root)) {
  let content = fs.readFileSync(file, 'utf8');
  const original = content;
  for (const [pattern, value] of replacements) content = content.replace(pattern, value);
  if (!authScreens.has(path.basename(file)) && content.includes('SafeAreaView')) {
    content = content.replace(/SafeAreaView/g, 'AppScreen');
    content = content.replace(
      /import AppScreen from 'react-native-safe-area-context';/,
      "import AppScreen from '../../components/common/AppScreen';"
    );
    content = content.replace(
      /import \{ AppScreen \} from 'react-native-safe-area-context';/,
      "import AppScreen from '../../components/common/AppScreen';"
    );
  }
  content = ensureColorsImport(file, content);
  if (content !== original) fs.writeFileSync(file, content);
}

const leftovers = [];
for (const file of walk(root)) {
  const content = fs.readFileSync(file, 'utf8');
  const hexes = content.match(/#[0-9A-Fa-f]{3,8}/g) || [];
  const interesting = hexes.filter((hex) => !['#FFFFFF', '#FFF', '#ffffff', '#fff', '#050814', '#09112B'].includes(hex));
  if (interesting.length) leftovers.push(`${path.relative(root, file)}: ${[...new Set(interesting)].join(', ')}`);
}
console.log(leftovers.join('\n') || 'No leftover palette hexes');
