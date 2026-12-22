import React from 'react';
import { act, create } from 'react-test-renderer';
import { TouchableOpacity } from 'react-native';
import WorkspaceCard from '../src/components/workspace/WorkspaceCard';

describe('WorkspaceCard navigation actions', () => {
  test('opens the workspace from the card body while keeping Chat independent', () => {
    const onPress = jest.fn();
    const onChat = jest.fn();
    let renderer;
    act(() => {
      renderer = create(
        <WorkspaceCard
          workspace={{ id: 7, name: 'Delivery', description: 'Team workspace', memberCount: 2 }}
          onPress={onPress}
          onChat={onChat}
        />
      );
    });
    const buttons = renderer.root.findAllByType(TouchableOpacity);

    expect(buttons).toHaveLength(2);
    act(() => buttons[0].props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onChat).not.toHaveBeenCalled();

    act(() => buttons[1].props.onPress());
    expect(onChat).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
