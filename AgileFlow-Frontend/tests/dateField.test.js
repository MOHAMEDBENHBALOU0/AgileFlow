import React from 'react';
import renderer, { act } from 'react-test-renderer';
import DateField from '../src/components/common/DateField';

jest.mock('@react-native-community/datetimepicker', () => 'DateTimePicker');

describe('DateField native integration', () => {
  test('renders the date picker only after pressing the date control', () => {
    const onChange = jest.fn();
    let tree;
    act(() => { tree = renderer.create(<DateField value="2026-12-21" onChange={onChange} />); });
    expect(tree.root.findAllByType('DateTimePicker')).toHaveLength(0);
    const control = tree.root.findAll((node) => node.props?.accessibilityRole === 'button')[0];
    expect(control).toBeTruthy();
    act(() => { control.props.onPress(); });
    expect(tree.root.findAll((node) => node.type === 'DateTimePicker')).toHaveLength(1);
  });
});
