import fs from 'fs';
import path from 'path';
import React from 'react';
import { Image } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import BrandLogo from '../src/components/common/BrandLogo';
import BrandMark from '../src/components/common/BrandMark';
import { themes } from '../src/theme';

const root = path.join(__dirname, '..');
const { expo } = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
const splash = expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen')?.[1];

// Reads the PNG header: width, height, and whether the file has an alpha channel.
function readPng(file) {
  const data = fs.readFileSync(path.join(root, file));
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20), hasAlpha: [4, 6].includes(data[25]) };
}

function render(element) {
  let tree;
  act(() => { tree = renderer.create(element); });
  return tree;
}

test('the launcher icon is a 1024 square without transparency, as iOS requires', () => {
  expect(readPng(expo.icon)).toEqual({ width: 1024, height: 1024, hasAlpha: false });
});

test('the Android adaptive icon layers are transparent squares of the same size as the background', () => {
  const { foregroundImage, monochromeImage, backgroundImage } = expo.android.adaptiveIcon;
  [foregroundImage, monochromeImage].forEach((file) => {
    expect(readPng(file)).toEqual({ width: 1024, height: 1024, hasAlpha: true });
  });
  expect(readPng(backgroundImage)).toMatchObject({ width: 1024, height: 1024 });
});

test('the splash screen has a light and a dark version', () => {
  expect(splash.backgroundColor).toBe('#FFFFFF');
  expect(splash.dark.backgroundColor).toBe('#071B49');
  [splash.image, splash.dark.image].forEach((file) => expect(readPng(file)).toEqual({ width: 1024, height: 1024, hasAlpha: true }));
});

test('the app background matches the default theme', () => {
  expect(expo.backgroundColor).toBe(themes.dark.colors.background);
});

test('the mark drops its task columns when it is too small to read them', () => {
  const source = (size) => render(<BrandMark size={size} />).root.findByType(Image).props.source;
  expect(source(28)).not.toEqual(source(56));
});

test('the full logo is announced by its name', () => {
  expect(render(<BrandLogo />).root.findByType(Image).props.accessibilityLabel).toBe('AgileFlow');
});
