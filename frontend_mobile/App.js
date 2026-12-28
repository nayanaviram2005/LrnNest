import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AuthProvider, useAuth } from './src/context/AuthContext';

// Landing Screens
import HomeScreen from './src/screens/Landing/HomeScreen';

// Auth Screens
import StudentLoginScreen from './src/screens/Auth/StudentLoginScreen';
import TeacherLoginScreen from './src/screens/Auth/TeacherLoginScreen';
import AdminLoginScreen from './src/screens/Auth/AdminLoginScreen';

// Dashboard Screens
import StudentDashboardScreen from './src/screens/Dashboard/StudentDashboardScreen';
import TeacherDashboardScreen from './src/screens/Dashboard/TeacherDashboardScreen';
import AdminDashboardScreen from './src/screens/Dashboard/AdminDashboardScreen';

const Stack = createNativeStackNavigator();

const AppNavigator = () => {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return null; // Or a loading screen
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isAuthenticated ? (
        // Landing & Auth Stack
        <>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="StudentLogin" component={StudentLoginScreen} />
          <Stack.Screen name="TeacherLogin" component={TeacherLoginScreen} />
          <Stack.Screen name="AdminLogin" component={AdminLoginScreen} />
        </>
      ) : (
        // Dashboard Stack based on role
        <>
          {user?.role === 'student' && (
            <Stack.Screen name="StudentDashboard" component={StudentDashboardScreen} />
          )}
          {user?.role === 'teacher' && (
            <Stack.Screen name="TeacherDashboard" component={TeacherDashboardScreen} />
          )}
          {user?.role === 'admin' && (
            <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
          )}
        </>
      )}
    </Stack.Navigator>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}
