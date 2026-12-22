
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { WorkspaceProvider } from './src/context/WorkspaceContext';
import { ProjectProvider } from './src/context/ProjectContext';
import { TaskProvider } from './src/context/TaskContext';
import { SprintProvider } from './src/context/SprintContext';
import { AuthenticationProvider } from './src/context/AuthenticationContext';
import { ChatProvider } from './src/context/ChatContext';
import { NotificationProvider } from './src/context/NotificationContext';
import { navigationRef } from './src/navigation/navigationRef';
import { NavigationDrawerProvider } from './src/context/NavigationDrawerContext';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthenticationProvider>
        <NotificationProvider>
          <WorkspaceProvider>
            <ProjectProvider>
              <TaskProvider>
                <SprintProvider>
                  <ChatProvider>
                    <NavigationDrawerProvider>
                    <NavigationContainer ref={navigationRef}>
                      <StatusBar style="dark" />
                      <AppNavigator />
                    </NavigationContainer>
                    </NavigationDrawerProvider>
                  </ChatProvider>
                </SprintProvider>
              </TaskProvider>
            </ProjectProvider>
          </WorkspaceProvider>
        </NotificationProvider>
      </AuthenticationProvider>
    </SafeAreaProvider>
  );
}
