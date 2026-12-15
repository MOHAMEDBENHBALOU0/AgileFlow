
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import { WorkspaceProvider } from './src/context/WorkspaceContext';
import { ProjectProvider } from './src/context/ProjectContext';
import { TaskProvider } from './src/context/TaskContext';
import { SprintProvider } from './src/context/SprintContext';

export default function App() {
  return (
    <SafeAreaProvider>
      <WorkspaceProvider>
        <TaskProvider>
          <ProjectProvider>
            <SprintProvider>
              <NavigationContainer>
                <StatusBar style="dark" />
                <AppNavigator />
              </NavigationContainer>
            </SprintProvider>
          </ProjectProvider>
        </TaskProvider>
      </WorkspaceProvider>
    </SafeAreaProvider>
  );
}
