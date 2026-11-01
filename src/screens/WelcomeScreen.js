import React from "react";
import { ScrollView, Image, Text, TouchableOpacity, StyleSheet } from "react-native";

export default function WelcomeScreen({ navigation }) {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#FFFFFF' }} contentContainerStyle={styles.container}>
      <Image source={require('../../assets/goplan-neon-icon.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="Logo de GoPlan" />
      <Text style={styles.title}>GoPlan</Text>
      <Text style={styles.subtitle}>Descubre, crea y comparte</Text>

      <TouchableOpacity style={[styles.btn, styles.primary]} onPress={() => navigation.navigate("Login")}>
        <Text style={styles.btnText}>Iniciar sesión</Text>
      </TouchableOpacity>

      <TouchableOpacity style={[styles.btn, styles.secondary]} onPress={() => navigation.navigate("Register")}>
        <Text style={styles.btnText}>Crear cuenta</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:{ 
    flexGrow:1,
    justifyContent:"center", 
    alignItems:"center", 
    padding:24,
    backgroundColor:"#FFFFFF"
  },
  logo: { width: 190, height: 190, borderRadius: 36, marginBottom: 20 },

  title:{ 
    fontSize:28, 
    fontWeight:"700", 
    marginBottom:8,
    color:"#111827"
  },

  subtitle:{ 
    fontSize:16, 
    color:"#4B5563", 
    marginBottom:24 
  },

  btn:{ 
    width:"100%", 
    padding:14, 
    borderRadius:12, 
    alignItems:"center", 
    marginBottom:12 
  },

  primary:{ 
    backgroundColor:"#111827" 
  },

  secondary:{ 
    backgroundColor:"#4B5563" 
  },

  btnText:{ 
    color:"#FFFFFF", 
    fontWeight:"600" 
  },
});
