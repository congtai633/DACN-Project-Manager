import React, { createContext, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Provider, useDispatch, useSelector } from "react-redux";
import { StatusBar } from "expo-status-bar";
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
} from "@react-navigation/native";
import { PaperProvider, MD3LightTheme, MD3DarkTheme } from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";

import AppNavigator, { linking } from "./src/navigation/AppNavigator";
import {
  bootstrapAuth,
  selectAuthBootstrapped,
  store,
} from "./src/redux-thunk";
import { injectStore } from "./src/redux-thunk/api/client";

injectStore(store);

export const ThemeContext = createContext();

const lightColors = {
  primary: "#2563EB",

  // Đổi màu phụ từ tím sang xanh ngọc
  secondary: "#0EA5A8",

  background: "#F8FAFC",
  surface: "#FFFFFF",
  card: "#FFFFFF",
  text: "#020617",
  subText: "#64748B",
  border: "#E2E8F0",
};

const darkColors = {
  primary: "#8B9EFF",

  // Đổi màu phụ từ tím sang xanh ngọc sáng
  secondary: "#67E8F9",

  background: "#0F172A",
  surface: "#1E293B",
  card: "#1E293B",
  text: "#F8FAFC",
  subText: "#CBD5E1",
  border: "#334155",
};

const paperLightTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: lightColors.primary,
    secondary: lightColors.secondary,
    background: lightColors.background,
    surface: lightColors.surface,
    onSurface: lightColors.text,
  },
};

const paperDarkTheme = {
  ...MD3DarkTheme,
  colors: {
    ...MD3DarkTheme.colors,
    primary: darkColors.primary,
    secondary: darkColors.secondary,
    background: darkColors.background,
    surface: darkColors.surface,
    onSurface: darkColors.text,
  },
};

const navigationLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: lightColors.primary,
    background: lightColors.background,
    card: lightColors.surface,
    text: lightColors.text,
    border: lightColors.border,
  },
};

const navigationDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: darkColors.primary,
    background: darkColors.background,
    card: darkColors.surface,
    text: darkColors.text,
    border: darkColors.border,
  },
};


function BootstrapApp() {
  const dispatch = useDispatch();
  const bootstrapped = useSelector(selectAuthBootstrapped);

  useEffect(() => {
    dispatch(bootstrapAuth());
  }, [dispatch]);

  if (!bootstrapped) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return <AppNavigator />;
}

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(false);

  const colors = isDarkMode ? darkColors : lightColors;

  useEffect(() => {
    loadTheme();
  }, []);

  useEffect(() => {
    saveTheme();
  }, [isDarkMode]);

  const loadTheme = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem("isDarkMode");

      if (savedTheme !== null) {
        setIsDarkMode(JSON.parse(savedTheme));
      }
    } catch (error) {
      console.log("Load theme error:", error);
    }
  };

  const saveTheme = async () => {
    try {
      await AsyncStorage.setItem("isDarkMode", JSON.stringify(isDarkMode));
    } catch (error) {
      console.log("Save theme error:", error);
    }
  };

  return (
    <Provider store={store}>
      <ThemeContext.Provider
        value={{
          isDarkMode,
          setIsDarkMode,
          colors,
        }}
      >
        <PaperProvider theme={isDarkMode ? paperDarkTheme : paperLightTheme}>
          <NavigationContainer
            theme={isDarkMode ? navigationDarkTheme : navigationLightTheme}
            linking={linking}
          >
            <StatusBar style={isDarkMode ? "light" : "dark"} />
            <BootstrapApp />
          </NavigationContainer>
        </PaperProvider>
      </ThemeContext.Provider>
    </Provider>
  );
}
