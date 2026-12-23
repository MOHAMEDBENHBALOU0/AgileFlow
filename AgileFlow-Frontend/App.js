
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
import { DialogProvider } from './src/context/DialogContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';

function ThemedNavigation() {
  const { isDark, navigationTheme } = useTheme();
  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppNavigator />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthenticationProvider>
          <NotificationProvider>
            <WorkspaceProvider>
              <ProjectProvider>
                <TaskProvider>
                  <SprintProvider>
                    <ChatProvider>
                      <NavigationDrawerProvider>
                        <DialogProvider>
                          <ThemedNavigation />
                        </DialogProvider>
                      </NavigationDrawerProvider>
                    </ChatProvider>
                  </SprintProvider>
                </TaskProvider>
              </ProjectProvider>
            </WorkspaceProvider>
          </NotificationProvider>
        </AuthenticationProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
