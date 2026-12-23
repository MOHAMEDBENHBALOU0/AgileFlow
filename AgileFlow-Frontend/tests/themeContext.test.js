import React from 'react';
import { act, create } from 'react-test-renderer';
import { Appearance, Text } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import ThemeSelector from '../src/components/common/ThemeSelector';
import { ThemeProvider, createStyles, useTheme } from '../src/context/ThemeContext';
import { themes } from '../src/theme';

const mockStore = {};
let mockScheme = 'light';
jest.mock('expo-secure-store', () => ({ getItem: jest.fn((key) => mockStore[key] ?? null), setItemAsync: jest.fn(async (key, value) => { mockStore[key] = value; }) }));
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({ __esModule: true, default: () => mockScheme }));

const useStyles = createStyles(({ colors }) => ({ text: { color: colors.text } }));
let theme;
function Probe() { theme = useTheme(); const styles = useStyles(); return <Text testID="probe" style={styles.text}>x</Text>; }
const mount = async () => {
  let tree;
  await act(async () => { tree = create(<ThemeProvider><Probe /><ThemeSelector /></ThemeProvider>); });
  return {
    color: () => [].concat(tree.root.findByProps({ testID: 'probe' }).props.style)[0].color,
    choose: (label) => act(async () => { tree.root.findAll((node) => node.props.accessibilityLabel === `${label} theme` && node.props.onPress)[0].props.onPress(); }),
    update: () => act(async () => { tree.update(<ThemeProvider><Probe /><ThemeSelector /></ThemeProvider>); }),
    unmount: () => act(async () => { tree.unmount(); }),
  };
};

beforeEach(() => { Object.keys(mockStore).forEach((key) => delete mockStore[key]); mockScheme = 'light'; jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {}); });

test('starts dark and ignores the phone setting until System is chosen', async () => {
  const app = await mount();
  expect(theme.mode).toBe('dark');
  await app.choose('System');
  expect(theme.mode).toBe('light');
  mockScheme = 'dark';
  await app.update();
  expect(theme.mode).toBe('dark');
  await app.unmount();
});

test('switches every themed style at once and remembers the choice after a restart', async () => {
  const first = await mount();
  expect(first.color()).toBe(themes.dark.colors.text);
  await first.choose('Light');
  expect(first.color()).toBe(themes.light.colors.text);
  expect(Appearance.setColorScheme).toHaveBeenLastCalledWith('light');
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('agileflow.theme', 'light');
  await first.unmount();
  const second = await mount();
  expect(second.color()).toBe(themes.light.colors.text);
  await second.unmount();
});

test('both modes define the same tokens and keep text readable', () => {
  const luminance = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (a, b) => { const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y); return (light + 0.05) / (dark + 0.05); };
  expect(Object.keys(themes.light.colors)).toEqual(Object.keys(themes.dark.colors));
  Object.values(themes).forEach(({ colors, tones }) => {
    ['text', 'navySoft', 'textMuted', 'placeholder', 'indigo', 'violet', 'success', 'warning', 'danger'].forEach((ink) => {
      ['background', 'surface', 'surfaceMuted'].forEach((paper) => expect(contrast(colors[ink], colors[paper])).toBeGreaterThanOrEqual(4.5));
    });
    Object.values(tones).forEach(({ fg, bg }) => expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5));
    ['accent', 'accentViolet', 'successFill', 'dangerFill'].forEach((fill) => expect(contrast(colors.onAccent, colors[fill])).toBeGreaterThanOrEqual(4.5));
  });
});

test('no screen or component keeps fixed theme colours', () => {
  const fs = require('fs');
  const path = require('path');
  const files = [];
  const walk = (folder) => fs.readdirSync(folder, { withFileTypes: true }).forEach((entry) => (entry.isDirectory() ? walk(path.join(folder, entry.name)) : files.push(path.join(folder, entry.name))));
  walk(path.join(__dirname, '../src'));
  const offenders = files.filter((file) => /import \{[^}]*\b(colors|gradients|shadows|typography|tones)\b[^}]*\} from '[^']*\/theme'/.test(fs.readFileSync(file, 'utf8')));
  expect(offenders).toEqual([]);
});
