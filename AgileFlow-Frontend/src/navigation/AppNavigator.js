
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import EmailVerificationScreen from '../screens/auth/EmailVerificationScreen';
import ResetPasswordScreen from '../screens/auth/ResetPasswordScreen';
import WorkspaceDashboardScreen from '../screens/workspace/WorkspaceDashboardScreen';
import CreateWorkspaceScreen from '../screens/workspace/CreateWorkspaceScreen';
import JoinWorkspaceScreen from '../screens/workspace/JoinWorkspaceScreen';
import WorkspaceMembersScreen from '../screens/workspace/WorkspaceMembersScreen';
import WorkspaceSettingsScreen from '../screens/workspace/WorkspaceSettingsScreen';
import ProjectOverviewScreen from '../screens/project/ProjectOverviewScreen';
import CreateProjectScreen from '../screens/project/CreateProjectScreen';
import EditProjectScreen from '../screens/project/EditProjectScreen';
import TaskListScreen from '../screens/task/TaskListScreen';
import CreateTaskScreen from '../screens/task/CreateTaskScreen';
import TaskDetailsScreen from '../screens/task/TaskDetailsScreen';
import EditTaskScreen from '../screens/task/EditTaskScreen';
import KanbanBoardScreen from '../screens/kanban/KanbanBoardScreen';
import ProductBacklogScreen from '../screens/scrum/ProductBacklogScreen';
import SprintPlanningScreen from '../screens/scrum/SprintPlanningScreen';
import SprintBacklogScreen from '../screens/scrum/SprintBacklogScreen';
import SprintBoardScreen from '../screens/scrum/SprintBoardScreen';
import SprintReviewScreen from '../screens/scrum/SprintReviewScreen';
import ScrumStatisticsScreen from '../screens/scrum/ScrumStatisticsScreen';
import SprintRetrospectiveScreen from '../screens/scrum/SprintRetrospectiveScreen';
import AuthLoadingScreen from '../screens/auth/AuthLoadingScreen';
import { useAuthentication } from '../context/AuthenticationContext';
import ChatHomeScreen from '../screens/chat/ChatHomeScreen';
import ChatConversationScreen from '../screens/chat/ChatConversationScreen';
import NotificationScreen from '../screens/notification/NotificationScreen';
import NotificationPreferencesScreen from '../screens/notification/NotificationPreferencesScreen';
import ProfileScreen from '../screens/account/ProfileScreen';
import AccountSettingsScreen from '../screens/account/AccountSettingsScreen';
import GlobalHeader from '../components/navigation/GlobalHeader';
import AppDrawer from '../components/navigation/AppDrawer';
import { useTheme } from '../context/ThemeContext';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { colors } = useTheme();
  const { status } = useAuthentication();

  if (status === 'restoring') return <AuthLoadingScreen />;

  return (
    <>
    <Stack.Navigator
      initialRouteName={status === 'authenticated' ? 'WorkspaceDashboard' : 'Login'}
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {status === 'authenticated' ? (
        <>
          <Stack.Screen name="WorkspaceDashboard" component={WorkspaceDashboardScreen} />
          <Stack.Screen name="CreateWorkspace" component={CreateWorkspaceScreen} />
          <Stack.Screen name="JoinWorkspace" component={JoinWorkspaceScreen} />
          <Stack.Screen name="WorkspaceMembers" component={WorkspaceMembersScreen} />
          <Stack.Screen name="WorkspaceSettings" component={WorkspaceSettingsScreen} />
          <Stack.Screen name="ProjectOverview" component={ProjectOverviewScreen} />
          <Stack.Screen name="CreateProject" component={CreateProjectScreen} />
          <Stack.Screen name="EditProject" component={EditProjectScreen} />
          <Stack.Screen name="TaskList" component={TaskListScreen} />
          <Stack.Screen name="CreateTask" component={CreateTaskScreen} />
          <Stack.Screen name="TaskDetails" component={TaskDetailsScreen} />
          <Stack.Screen name="EditTask" component={EditTaskScreen} />
          <Stack.Screen name="KanbanBoard" component={KanbanBoardScreen} />
          <Stack.Screen name="ProductBacklog" component={ProductBacklogScreen} />
          <Stack.Screen name="SprintPlanning" component={SprintPlanningScreen} />
          <Stack.Screen name="SprintBacklog" component={SprintBacklogScreen} />
          <Stack.Screen name="SprintBoard" component={SprintBoardScreen} />
          <Stack.Screen name="SprintReview" component={SprintReviewScreen} />
          <Stack.Screen name="SprintRetrospective" component={SprintRetrospectiveScreen} />
          <Stack.Screen name="ScrumStatistics" component={ScrumStatisticsScreen} />
          <Stack.Screen name="ChatHome" component={ChatHomeScreen} />
          <Stack.Screen name="ChatConversation" component={ChatConversationScreen} />
          <Stack.Screen name="Notifications" component={NotificationScreen} />
          <Stack.Screen name="NotificationPreferences" component={NotificationPreferencesScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="AccountSettings" component={AccountSettingsScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
          <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        </>
      )}
    </Stack.Navigator>
    {status === 'authenticated' ? <><GlobalHeader /><AppDrawer /></> : null}
    </>
  );
}
