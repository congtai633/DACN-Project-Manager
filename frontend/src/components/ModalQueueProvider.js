import React, { createContext, useContext, useState, useCallback } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { StyleSheet as RNStyleSheet, View as RNView, Text as RNText, Modal as RNModal, TouchableOpacity as RNTouchableOpacity, ActivityIndicator as RNActivityIndicator } from 'react-native';

const ModalQueueContext = createContext({
  showModal: () => {},
  showToast: () => {},
  hideModal: () => {},
  showLoading: () => {},
  hideLoading: () => {},
});

export const useModalQueue = () => useContext(ModalQueueContext);

export const ModalQueueProvider = ({ children }) => {
  const [modalQueue, setModalQueue] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("");
  const [toast, setToast] = useState(null);

  const showModal = useCallback((modalConfig) => {
    const features = require('../config/features').default;
    if (!features.MODAL_QUEUE) {
      const { Alert } = require('react-native');
      const buttons = modalConfig.buttons ? modalConfig.buttons.map(b => ({ text: b.text, onPress: b.onPress })) : [{ text: 'OK' }];
      Alert.alert(modalConfig.title || '', modalConfig.message || '', buttons);
      return;
    }
    setModalQueue((prev) => [...prev, { id: Date.now().toString(), ...modalConfig }]);
  }, []);

  const hideModal = useCallback(() => {
    setModalQueue((prev) => prev.slice(1));
  }, []);

  const showToast = useCallback((message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const showLoading = useCallback((text = "Đang xử lý...") => {
    setLoadingText(text);
    setIsLoading(true);
  }, []);

  const hideLoading = useCallback(() => {
    setIsLoading(false);
  }, []);

  const currentModal = modalQueue[0];

  return (
    <ModalQueueContext.Provider value={{ showModal, hideModal, showToast, showLoading, hideLoading }}>
      {children}
      
      {/* Loading Overlay */}
      {isLoading && (
        <RNModal transparent animationType="fade" visible={isLoading}>
          <RNView style={styles.loadingOverlay}>
            <RNView style={styles.loadingBox}>
              <RNActivityIndicator size="large" color="#007bff" />
              <RNText style={styles.loadingText}>{loadingText}</RNText>
            </RNView>
          </RNView>
        </RNModal>
      )}

      {/* Global Modals */}
      {currentModal && (
        <RNModal transparent animationType="slide" visible={!!currentModal} onRequestClose={hideModal}>
          <RNView style={styles.modalOverlay}>
            <RNView style={styles.modalContainer}>
              <RNText style={styles.modalTitle}>{currentModal.title}</RNText>
              <RNText style={styles.modalMessage}>{currentModal.message}</RNText>
              <RNView style={styles.buttonRow}>
                {currentModal.buttons ? (
                  currentModal.buttons.map((btn, index) => (
                    <RNTouchableOpacity
                      key={index}
                      style={[styles.button, btn.style === 'destructive' ? styles.btnDestructive : styles.btnPrimary]}
                      onPress={() => {
                        hideModal();
                        if (btn.onPress) btn.onPress();
                      }}
                    >
                      <RNText style={styles.buttonText}>{btn.text}</RNText>
                    </RNTouchableOpacity>
                  ))
                ) : (
                  <RNTouchableOpacity style={styles.button} onPress={hideModal}>
                    <RNText style={styles.buttonText}>OK</RNText>
                  </RNTouchableOpacity>
                )}
              </RNView>
            </RNView>
          </RNView>
        </RNModal>
      )}

      {/* Global Toast */}
      {toast && (
        <RNView style={[styles.toastContainer, toast.type === "error" ? styles.toastError : styles.toastInfo]}>
          <RNText style={styles.toastText}>{toast.message}</RNText>
        </RNView>
      )}
    </ModalQueueContext.Provider>
  );
};

const styles = RNStyleSheet.create({
  loadingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingBox: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 8,
    alignItems: 'center',
    elevation: 5,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#333',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#fff',
    width: '80%',
    padding: 24,
    borderRadius: 12,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#111',
  },
  modalMessage: {
    fontSize: 16,
    color: '#444',
    marginBottom: 20,
    lineHeight: 22,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  button: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 6,
    backgroundColor: '#007bff',
  },
  btnDestructive: {
    backgroundColor: '#dc3545',
  },
  btnPrimary: {
    backgroundColor: '#007bff',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  toastContainer: {
    position: 'absolute',
    bottom: 50,
    left: 20,
    right: 20,
    padding: 15,
    borderRadius: 8,
    elevation: 6,
    zIndex: 9999,
  },
  toastInfo: {
    backgroundColor: '#333',
  },
  toastError: {
    backgroundColor: '#dc3545',
  },
  toastText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
  },
});
