import React, { useState } from 'react';
import { 
  View, 
  Text, 
  Image, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Linking,
  Modal,
  Dimensions,
  FlatList
} from 'react-native';
import { Feather, Ionicons, MaterialIcons } from '@expo/vector-icons';

const { width: viewportWidth } = Dimensions.get('window');

const HostelDetail = ({ route }) => {
  const { hostel } = route.params || {};
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [mapModalVisible, setMapModalVisible] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState(null);

  // Safe data extraction with fallbacks
  const images = hostel?.images || [];
  const amenities = hostel?.amenities || [];
  const location = hostel?.location || {};
  const price = hostel?.price || 'N/A';
  const rooms = hostel?.rooms || 'N/A';
  const bedsPerRoom = hostel?.bedsPerRoom || 'N/A';

  // Handle location data
  const getLocationText = () => {
    if (typeof location === 'string') return location;
    if (location.address) return location.address;
    if (location.coordinates) return `Coordinates: ${location.coordinates.join(', ')}`;
    return 'Location not specified';
  };

  const getCoordinates = () => {
    if (!location?.coordinates) return null;
    return {
      latitude: location.coordinates[1],
      longitude: location.coordinates[0]
    };
  };

  const handleCall = () => {
    Linking.openURL(`tel:${'03001234567'}`);
  };

  const handleMessage = () => {
    Linking.openURL(`sms:${'03001234567'}`);
  };

  const handleDirection = () => {
    const coordinates = getCoordinates();
    if (coordinates) {
      const { latitude, longitude } = coordinates;
      Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`);
    }
  };

  const renderImageItem = ({ item }) => (
    <TouchableOpacity onPress={() => setFullscreenImage(item)}>
      <Image 
        source={{ uri: item }} 
        style={styles.image}
      />
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.container}>
      {/* Image Slider */}
      {images.length > 0 && (
        <View style={styles.imageSliderContainer}>
          <FlatList
            horizontal
            pagingEnabled
            data={images}
            renderItem={renderImageItem}
            keyExtractor={(item, index) => index.toString()}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => {
              const index = Math.round(e.nativeEvent.contentOffset.x / viewportWidth);
              setActiveImageIndex(index);
            }}
          />
          <View style={styles.imageCounter}>
            <Text style={styles.imageCounterText}>
              {activeImageIndex + 1}/{images.length}
            </Text>
          </View>
        </View>
      )}

      {/* Hostel Info */}
      <View style={styles.infoContainer}>
        <Text style={styles.name}>{hostel?.name || 'Hostel Name'}</Text>
        
        <View style={styles.ratingContainer}>
          <Ionicons name="star" size={20} color="#FFD700" />
          <Text style={styles.ratingText}>4.8 (120 reviews)</Text>
        </View>

        {/* Location */}
        <TouchableOpacity 
          style={styles.locationContainer}
          onPress={() => setMapModalVisible(true)}
          activeOpacity={0.8}
        >
          <Feather name="map-pin" size={18} color="#6A0DAD" />
          <Text style={styles.locationText} numberOfLines={2}>
            {getLocationText()}
          </Text>
          <Feather name="chevron-right" size={18} color="#888" />
        </TouchableOpacity>

        {/* Quick Info */}
        <View style={styles.quickInfoContainer}>
          <View style={styles.quickInfoItem}>
            <Feather name="dollar-sign" size={18} color="#6A0DAD" />
            <Text style={styles.quickInfoText}>${price}/month</Text>
          </View>
          <View style={styles.quickInfoItem}>
            <Feather name="home" size={18} color="#6A0DAD" />
            <Text style={styles.quickInfoText}>{rooms} rooms</Text>
          </View>
          <View style={styles.quickInfoItem}>
            <Feather name="users" size={18} color="#6A0DAD" />
            <Text style={styles.quickInfoText}>{bedsPerRoom} beds/room</Text>
          </View>
        </View>

        {/* Amenities */}
        {amenities.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Amenities</Text>
            <View style={styles.amenitiesContainer}>
              {amenities.map((amenity, index) => (
                <View key={index} style={styles.amenityItem}>
                  <Text style={styles.amenityText}>{amenity}</Text>
                </View>
              ))}
            </View>
          </>
        )}

       
      </View>

      {/* Fullscreen Image Modal */}
      <Modal visible={!!fullscreenImage} transparent={true}>
        <View style={styles.fullscreenImageContainer}>
          <Image 
            source={{ uri: fullscreenImage }} 
            style={styles.fullscreenImage} 
            resizeMode="contain"
          />
          <TouchableOpacity 
            style={styles.closeImageButton}
            onPress={() => setFullscreenImage(null)}
          >
            <Feather name="x" size={30} color="#fff" />
          </TouchableOpacity>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  imageSliderContainer: {
    height: 250,
    position: 'relative',
  },
  image: {
    width: viewportWidth,
    height: 250,
  },
  imageCounter: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  imageCounterText: {
    color: '#fff',
    fontSize: 14,
  },
  infoContainer: {
    padding: 20,
  },
  name: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 5,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  ratingText: {
    marginLeft: 5,
    color: '#888',
    fontSize: 16,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    marginBottom: 15,
  },
  locationText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: '#555',
  },
  quickInfoContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  quickInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    padding: 10,
    borderRadius: 8,
    flex: 1,
    marginHorizontal: 5,
    justifyContent: 'center',
  },
  quickInfoText: {
    marginLeft: 5,
    fontSize: 14,
    color: '#555',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
    marginTop: 10,
  },
  amenitiesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
  },
  amenityItem: {
    backgroundColor: '#f0e6ff',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
    marginBottom: 10,
  },
  amenityText: {
    color: '#6A0DAD',
    fontSize: 14,
  },

  buttonText: {
    color: '#fff',
    marginLeft: 8,
    fontWeight: 'bold',
  },
  fullscreenImageContainer: {
    flex: 1,
    backgroundColor: 'black',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenImage: {
    width: '100%',
    height: '100%',
  },
  closeImageButton: {
    position: 'absolute',
    top: 40,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default HostelDetail;