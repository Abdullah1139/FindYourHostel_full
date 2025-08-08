import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  ScrollView,
  Alert,
  Dimensions
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import MapView, { Marker, Callout } from 'react-native-maps';
import { BASE_URL } from '../../service/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import Checkbox from 'expo-checkbox';
import * as Location from 'expo-location';

const { width, height } = Dimensions.get('window');

const SearchHostel = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [hostels, setHostels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [priceRange, setPriceRange] = useState([0, 50000]);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [showMapView, setShowMapView] = useState(false);
  const [mapRegion, setMapRegion] = useState({
    latitude: 24.8607, // Default to Pakistan coordinates
    longitude: 67.0011,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  const [reviewStats, setReviewStats] = useState({});
  const [userLocation, setUserLocation] = useState(null);
const [locationError, setLocationError] = useState(null);
const [nearbyHostels, setNearbyHostels] = useState([]);
const [showNearby, setShowNearby] = useState(false);

  const navigation = useNavigation();

  // Common amenities to filter by
  const amenitiesList = [
    'Ac',
    'Wifi',
    'Gas',
    'Laundry',
    'Geyser',
    'Parking',
    'Kitchen',
    'Security'
  ];

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const storedToken = await AsyncStorage.getItem('userToken');
      if (!storedToken) {
        Alert.alert('Error', 'Please login to view hostels');
        navigation.navigate('Login');
        return;
      }
      setToken(storedToken);
      await fetchHostelsWithRooms(storedToken);
    } catch (error) {
      console.error('Initialization error:', error);
      Alert.alert('Error', 'Failed to load hostels');
    } finally {
      setLoading(false);
    }
  };


  const fetchHostelsWithRooms = async (authToken) => {
    try {
      const hostelsResponse = await fetch(`${BASE_URL}/hostels/all`, {
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });
  
      if (hostelsResponse.status === 401) {
        Alert.alert('Session Expired', 'Please login again');
        await AsyncStorage.removeItem('userToken');
        navigation.navigate('Login');
        return;
      }
  
      if (!hostelsResponse.ok) {
        throw new Error(`Failed to fetch hostels: ${hostelsResponse.status}`);
      }
  
      const hostelsData = await hostelsResponse.json();
      
      const hostelsWithRooms = await Promise.all(
        hostelsData.map(async (hostel) => {
          try {
            const roomsResponse = await fetch(`${BASE_URL}/rooms/hostel/${hostel._id}`, {
              headers: {
                'Authorization': `Bearer ${authToken}`,
              },
            });
            
            if (!roomsResponse.ok) {
              console.warn(`Failed to fetch rooms for hostel ${hostel._id}: ${roomsResponse.status}`);
              return { 
                ...hostel, 
                rooms: [],
                roomsError: `Failed to load room data (Status: ${roomsResponse.status})`
              };
            }
            
            const rooms = await roomsResponse.json();
            return { 
              ...hostel, 
              rooms,
              roomsError: null
            };
          } catch (error) {
            console.error(`Error fetching rooms for hostel ${hostel._id}:`, error);
            return { 
              ...hostel, 
              rooms: [],
              roomsError: 'Network error loading room data'
            };
          }
        })
      );
  
      setHostels(hostelsWithRooms);
      
      // Set initial map region based on hostels if available
      if (hostelsWithRooms.length > 0 && hostelsWithRooms[0].location?.coordinates) {
        setMapRegion({
          latitude: hostelsWithRooms[0].location.coordinates[1],
          longitude: hostelsWithRooms[0].location.coordinates[0],
          latitudeDelta: 0.0922,
          longitudeDelta: 0.0421,
        });
      }
    } catch (error) {
      console.error('Fetch error:', error);
      Alert.alert('Error', 'Failed to fetch hostels and rooms');
      setHostels([]);
    }
  };
const parseLocation = (location) => {
  if (!location) return null;
  
  // If location is already in correct format
  if (location.type === "Point" && location.coordinates) {
    return location;
  }
  
  // If coordinates array exists directly on location object
  if (location.coordinates && Array.isArray(location.coordinates)) {
    return {
      type: "Point",
      coordinates: location.coordinates,
      address: location.address || "Location not specified"
    };
  }
  
  return null;
};

const getUserLocation = async () => {
    try {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError('Permission to access location was denied');
        Alert.alert(
          'Location Permission Required',
          'Please enable location services to find nearby hostels',
          [{ text: 'OK' }]
        );
        return null;
      }

      let location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      });
      
      const coords = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };
      
      setUserLocation(coords);
      return coords;
    } catch (error) {
      console.error('Error getting location:', error);
      setLocationError('Error getting your location');
      Alert.alert(
        'Location Error',
        'Could not determine your current location',
        [{ text: 'OK' }]
      );
      return null;
    }
  };

const fetchNearbyHostels = async () => {
  try {
    setLoading(true);
    setNearbyHostels([]); // Clear previous results
    
    const coords = await getUserLocation();
    if (!coords) {
      setLoading(false);
      return;
    }

    const response = await fetch(
      `${BASE_URL}/hostels/nearby?latitude=${coords.latitude}&longitude=${coords.longitude}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'Failed to fetch nearby hostels');
    }

    if (!data.success || !Array.isArray(data.data)) {
      throw new Error(data.message || 'Invalid response format');
    }

    // Process hostels with rooms
    const hostelsWithRooms = await Promise.all(
      data.data.map(async (hostel) => {
        try {
          const roomsResponse = await fetch(`${BASE_URL}/rooms/hostel/${hostel._id}`, {
            headers: { 'Authorization': `Bearer ${token}` },
          });
          
          const rooms = roomsResponse.ok ? await roomsResponse.json() : [];
          return { 
            ...hostel, 
            rooms,
            roomsError: roomsResponse.ok ? null : 'Failed to load rooms'
          };
        } catch (error) {
          console.error(`Error fetching rooms for hostel ${hostel._id}:`, error);
          return { 
            ...hostel, 
            rooms: [],
            roomsError: 'Network error loading rooms'
          };
        }
      })
    );

    setNearbyHostels(hostelsWithRooms);
    setShowNearby(true);
    
    // Update map region to show nearby hostels
    if (hostelsWithRooms.length > 0) {
      const firstHostel = hostelsWithRooms[0];
      if (firstHostel.location?.coordinates) {
        setMapRegion({
          latitude: firstHostel.location.coordinates[1],
          longitude: firstHostel.location.coordinates[0],
          latitudeDelta: 0.0922,
          longitudeDelta: 0.0421,
        });
      }
    }
  } catch (error) {
    console.error('Error fetching nearby hostels:', error);
    Alert.alert(
      'Error', 
      error.message || 'Could not fetch nearby hostels'
    );
    setNearbyHostels([]);
  } finally {
    setLoading(false);
  }
};
  const normalizeAmenities = (amenities) => {
    if (!amenities) return [];
    
    // If amenities is already an array of strings (not CSV), return as is
    if (Array.isArray(amenities) && amenities.length > 0 && !amenities[0].includes(',')) {
      return amenities.map(a => a.trim());
    }
    
    // Handle case where amenities is an array with CSV string
    const amenityString = Array.isArray(amenities) ? amenities[0] : amenities;
    return amenityString.split(',').map(a => a.trim());
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchHostelsWithRooms(token);
    setRefreshing(false);
  };

const handleReserve = (hostel) => {
  try {
    if (!hostel || !hostel._id) {
      throw new Error('Invalid hostel data');
    }

    // Parse the location data before passing it
    const locationData = parseLocation(hostel.location);
    
    navigation.navigate('Reservation', { 
      hostel: {
        ...hostel,
        location: locationData.address || 'Location not specified', // Only pass the address string
        coordinates: locationData.coordinates // Pass coordinates separately if needed
      },
      rooms: hostel.rooms || []
    });
  } catch (error) {
    console.error('Error navigating to reservation:', error);
    Alert.alert('Error', 'Could not load hostel details');
  }
};

  const toggleAmenity = (amenity) => {
    setSelectedAmenities(prev => {
      if (prev.includes(amenity)) {
        return prev.filter(a => a !== amenity);
      } else {
        return [...prev, amenity];
      }
    });
  };

  const applyFilters = () => {
    setShowFilters(false);
  };

  const resetFilters = () => {
    setPriceRange([0, 50000]);
    setSelectedAmenities([]);
  };

  const toggleMapView = () => {
    setShowMapView(!showMapView);
  };

 const filteredHostels = hostels.filter((hostel) => {
  const matchesSearch = 
    hostel.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (hostel.location?.address?.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (typeof hostel.location === 'string' && hostel.location.toLowerCase().includes(searchQuery.toLowerCase()));

  const hasMatchingRooms = hostel.rooms.some(room => 
    room.pricePerBed >= priceRange[0] && 
    room.pricePerBed <= priceRange[1]
  );

  const hostelAmenities = normalizeAmenities(hostel.amenities);

  const matchesAmenities = 
    selectedAmenities.length === 0 ||
    selectedAmenities.every(amenity => 
      hostelAmenities.includes(amenity)
    );

  return matchesSearch && (hostel.rooms.length === 0 || hasMatchingRooms) && matchesAmenities;
});
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const d = R * c; // Distance in km
  return d;
};

const deg2rad = (deg) => {
  return deg * (Math.PI/180);
};

 
useEffect(() => {
  const fetchReviewStats = async () => {
    try {
      const stats = {};
      await Promise.all(
        hostels.map(async (hostel) => {
          const response = await fetch(`${BASE_URL}/reviews/stats/${hostel._id}`);
          const data = await response.json();
          if (data.success) {
            stats[hostel._id] = {
              count: data.count,
              averageRating: data.averageRating
            };
          }
        })
      );
      setReviewStats(stats);
    } catch (error) {
      console.error('Error fetching review stats:', error);
    }
  };

  if (hostels.length > 0) {
    fetchReviewStats();
  }
}, [hostels]);



// Update your renderHostelCard function to use the stats
const renderHostelCard = ({ item }) => {
  const prices = item.rooms.map(room => room.pricePerBed);
  const minPrice = prices.length ? Math.min(...prices) : 0;
  const maxPrice = prices.length ? Math.max(...prices) : 0;
  const stats = reviewStats[item._id] || { count: 0, averageRating: 0 };
  const locationData = parseLocation(item.location); // ✅ Defined early
  const hasValidCoordinates = locationData?.coordinates?.length === 2;

  const availableBeds = item.rooms.reduce((sum, room) => sum + (room.availableBeds || 0), 0);
  const isAvailable = availableBeds > 0;

  const hostelAmenities = normalizeAmenities(item.amenities);

  const getLocationText = () => {
    if (locationData?.address && locationData.address !== "Location selected") {
      return locationData.address;
    }
    if (locationData?.coordinates) {
      const [lng, lat] = locationData.coordinates;
      return `Near ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
    }
    if (typeof item.location === 'string') {
      return item.location;
    }
    return 'Location not specified';
  };

  const handleViewOnMap = () => {
    if (!hasValidCoordinates) {
      Alert.alert('Location Not Available', 'This hostel does not have valid location data.');
      return;
    }

    const [longitude, latitude] = locationData.coordinates;
    
    setMapRegion({
      latitude,
      longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
    setShowMapView(true);
  };

  return (
    <View style={styles.card}>
      {item.images?.[0] && (
        <Image source={{ uri: item.images[0] }} style={styles.image} />
      )}

      <View style={styles.cardContent}>
        <View style={styles.headerRow}>
          <Text style={styles.hostelName}>{item.name}</Text>
          <TouchableOpacity 
            style={styles.reviewBadge}
            onPress={() => navigation.navigate('Review', { hostelId: item._id })}
          >
            <Feather name="star" size={14} color="#FFD700" />
            <Text style={styles.reviewText}>
              {stats.averageRating > 0 ? stats.averageRating.toFixed(1) : 'Reviews'} ({stats.count})
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.hostelAddress}>{getLocationText()}</Text>

       {showNearby && userLocation && locationData?.coordinates?.length === 2 && (
  <Text style={styles.distanceText}>
    {calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      locationData.coordinates[1], // latitude
      locationData.coordinates[0]  // longitude
    ).toFixed(1)} km away
  </Text>
)}

        {item.roomsError ? (
          <>
            <Text style={styles.errorText}>{item.roomsError}</Text>
            <Text style={styles.priceRange}>Price: Information unavailable</Text>
          </>
        ) : item.rooms.length > 0 ? (
          <>
            <Text style={styles.priceRange}>
              Price: {minPrice === maxPrice ? 
                `${minPrice} PKR/bed` : 
                `${minPrice} - ${maxPrice} PKR/bed`}
            </Text>
            <Text style={styles.availability}>
              Available Beds: {availableBeds}
            </Text>
          </>
        ) : (
          <Text style={styles.priceRange}>No room information available</Text>
        )}

        {hostelAmenities.length > 0 && (
          <Text style={styles.amenities}>
            Facilities: {hostelAmenities.join(', ')}
          </Text>
        )}

        <View style={styles.buttonRow}>
          <TouchableOpacity 
            style={[
              styles.actionButton,
              styles.reserveButton,
              (!isAvailable || item.roomsError) && styles.disabledButton
            ]}
            onPress={() => handleReserve(item)}
            disabled={!isAvailable || item.roomsError}
          >
            <Text style={styles.reserveButtonText}>
              {item.roomsError ? 'Room Data Unavailable' : 
              isAvailable ? 'View Rooms' : 'No Beds Available'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[
              styles.actionButton,
              styles.mapButton,
              !hasValidCoordinates && styles.disabledButton
            ]}
            onPress={handleViewOnMap}
            disabled={!hasValidCoordinates}
          >
            <Feather name="map-pin" size={16} color="#FFF" />
            <Text style={styles.mapButtonText}>View on Map</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

// Update the renderMapMarkers function for better location display
const renderMapMarkers = () => {
  const markers = [];
  
  // Add user location marker if available
  if (userLocation) {
    markers.push(
      <Marker
        key="user-location"
        coordinate={userLocation}
        pinColor="#4285F4" // Blue color for user location
      >
        <Callout>
          <View style={styles.calloutContainer}>
            <Text style={styles.calloutTitle}>Your Location</Text>
          </View>
        </Callout>
      </Marker>
    );
  }

  // Add hostel markers
  const hostelMarkers = filteredHostels
    .map((hostel) => {
      const locationData = parseLocation(hostel.location);
      return { hostel, locationData };
    })
    .filter(({ locationData }) => locationData?.coordinates?.length === 2)
    .map(({ hostel, locationData }, index) => (
      <Marker
        key={`${hostel._id}-${index}`}
        coordinate={{
          latitude: locationData.coordinates[1],
          longitude: locationData.coordinates[0]
        }}
        pinColor="#6A0DAD"
      >
        <Callout onPress={() => handleReserve(hostel)}>
          <View style={styles.calloutContainer}>
            <Text style={styles.calloutTitle}>{hostel.name}</Text>
            <Text style={styles.calloutAddress}>
              {locationData?.address || 'See location on map'}
            </Text>
            {hostel.images?.[0] && (
              <Image 
                source={{ uri: hostel.images[0] }} 
                style={styles.calloutImage} 
                resizeMode="cover"
              />
            )}
            <Text style={styles.calloutPrice}>
              {hostel.rooms.length > 0 ? 
                `From ${Math.min(...hostel.rooms.map(r => r.pricePerBed))} PKR` : 
                'Price not available'}
            </Text>
            <TouchableOpacity 
              style={styles.calloutButton}
              onPress={() => handleReserve(hostel)}
            >
              <Text style={styles.calloutButtonText}>View Details</Text>
            </TouchableOpacity>
          </View>
        </Callout>
      </Marker>
    ));

  return [...markers, ...hostelMarkers];
};
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6A0DAD" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.searchContainer}>
        <Feather name="search" size={20} color="#333" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search hostels by name or location..."
          value={searchQuery}
          onChangeText={(text) => setSearchQuery(text)}
        />
        <TouchableOpacity 
          style={styles.filterButton}
          onPress={() => setShowFilters(true)}
        >
          <Feather name="filter" size={20} color="#6A0DAD" />
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.mapToggleButton}
          onPress={toggleMapView}
        >
          <Feather 
            name={showMapView ? "list" : "map"} 
            size={20} 
            color="#6A0DAD" 
          />
        </TouchableOpacity>
          
      </View>

      <Modal
        visible={showFilters}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setShowFilters(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Filter Hostels</Text>
            <TouchableOpacity onPress={() => setShowFilters(false)}>
              <Feather name="x" size={24} color="#6A0DAD" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>Price Range (PKR per bed)</Text>
              <View style={styles.priceRangeContainer}>
                <TextInput
                  style={styles.priceInput}
                  value={priceRange[0].toString()}
                  onChangeText={(text) => setPriceRange([parseInt(text) || 0, priceRange[1]])}
                  keyboardType="numeric"
                />
                <Text style={styles.priceRangeSeparator}>to</Text>
                <TextInput
                  style={styles.priceInput}
                  value={priceRange[1].toString()}
                  onChangeText={(text) => setPriceRange([priceRange[0], parseInt(text) || 0])}
                  keyboardType="numeric"
                />
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterTitle}>Amenities</Text>
              {amenitiesList.map((amenity) => (
                <View key={amenity} style={styles.checkboxContainer}>
                  <Checkbox
                    value={selectedAmenities.includes(amenity)}
                    onValueChange={() => toggleAmenity(amenity)}
                    color={selectedAmenities.includes(amenity) ? '#6A0DAD' : undefined}
                  />
                  <Text style={styles.checkboxLabel}>{amenity}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          <View style={styles.modalFooter}>
            <TouchableOpacity 
              style={styles.resetButton}
              onPress={resetFilters}
            >
              <Text style={styles.resetButtonText}>Reset Filters</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.applyButton}
              onPress={applyFilters}
            >
              <Text style={styles.applyButtonText}>Apply Filters</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

{showNearby ? 
 (
  <FlatList
    data={nearbyHostels}
    renderItem={renderHostelCard}
    keyExtractor={(item) => item._id}
    contentContainerStyle={styles.listContent}
    ListHeaderComponent={() => (
      <View style={styles.nearbyHeader}>
        <Text style={styles.nearbyHeaderText}>Hostels Near You</Text>
        <TouchableOpacity 
          onPress={() => setShowNearby(false)}
          style={styles.closeNearbyButton}
        >
          <Feather name="x" size={20} color="#6A0DAD" />
        </TouchableOpacity>
      </View>
    )}
    ListEmptyComponent={
  <View style={styles.emptyContainer}>
    {loading ? (
      <ActivityIndicator size="small" color="#6A0DAD" />
    ) : (
      <Text style={styles.noResultsText}>
        {locationError 
          ? 'Location access denied. Please enable permissions.'
          : 'No hostels found nearby'}
      </Text>
    )}
  </View>
}
  />
) : showMapView ? (
  <MapView
    style={styles.map}
    region={mapRegion}
    onRegionChangeComplete={setMapRegion}
    showsUserLocation={true}
    showsMyLocationButton={true}
  >
    {renderMapMarkers()}
  </MapView>
) : (
  <FlatList
    data={filteredHostels}
    renderItem={renderHostelCard}
    keyExtractor={(item) => item._id}
    contentContainerStyle={styles.listContent}
    ListEmptyComponent={
      <View style={styles.emptyContainer}>
        <Text style={styles.noResultsText}>No hostels found matching your criteria</Text>
      </View>
    }
    refreshControl={
      <RefreshControl
        refreshing={refreshing}
        onRefresh={onRefresh}
        colors={['#6A0DAD']}
      />
    }
  />
)}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 25,
    paddingHorizontal: 15,
    margin: 15,
    marginBottom: 10,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    height: 50,
    fontSize: 16,
  },
  filterButton: {
    marginLeft: 10,
    padding: 8,
  },
  mapToggleButton: {
    marginLeft: 10,
    padding: 8,
  },
  listContent: {
    paddingHorizontal: 15,
    paddingBottom: 20,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 50,
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  image: {
    width: '100%',
    height: 180,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
  cardContent: {
    padding: 15,
  },
  hostelName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#6A0DAD',
    marginBottom: 5,
  },
  hostelAddress: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  priceRange: {
    fontSize: 16,
    fontWeight: '600',
    color: '#2E8B57',
    marginBottom: 5,
  },
  availability: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
    fontStyle: 'italic',
  },
  amenities: {
    fontSize: 14,
    color: '#555',
    marginBottom: 15,
  },
  reserveButton: {
    backgroundColor: '#6A0DAD',
    paddingVertical: 12,
    borderRadius: 25,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#CCCCCC',
  },
  reserveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  noResultsText: {
    textAlign: 'center',
    fontSize: 16,
    color: '#666',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#FFF',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
    paddingBottom: 15,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#6A0DAD',
  },
  modalContent: {
    flex: 1,
  },
  filterSection: {
    marginBottom: 25,
  },
  filterTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 15,
    color: '#333',
  },
  priceRangeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  priceInput: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 8,
    padding: 10,
    width: 100,
    textAlign: 'center',
  },
  priceRangeSeparator: {
    marginHorizontal: 10,
    color: '#666',
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    marginLeft: 8,
  },
  checkboxLabel: {
    marginLeft: 12,
    fontSize: 16,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: '#EEE',
  },
  resetButton: {
    backgroundColor: '#EEE',
    padding: 15,
    borderRadius: 8,
    flex: 1,
    marginRight: 10,
    alignItems: 'center',
  },
  resetButtonText: {
    color: '#6A0DAD',
    fontWeight: '600',
  },
  applyButton: {
    backgroundColor: '#6A0DAD',
    padding: 15,
    borderRadius: 8,
    flex: 1,
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#FFF',
    fontWeight: '600',
  },
  errorText: {
    color: '#FF0000',
    fontSize: 14,
    marginBottom: 5,
    fontStyle: 'italic',
  },
  map: {
    width: '100%',
    height: '100%',
  },
  calloutContainer: {
    width: 200,
    padding: 10,
  },
  calloutTitle: {
    fontWeight: 'bold',
    fontSize: 16,
    marginBottom: 5,
  },
  calloutAddress: {
    fontSize: 12,
    color: '#666',
    marginBottom: 5,
  },
  calloutImage: {
    width: '100%',
    height: 100,
    borderRadius: 5,
    marginVertical: 5,
  },
  calloutPrice: {
    fontWeight: '600',
    color: '#2E8B57',
  },
    headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  reviewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F0FA',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  reviewText: {
    marginLeft: 4,
    fontSize: 12,
    color: '#6A0DAD',
  },
  buttonRow: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  marginTop: 10,
},
actionButton: {
  paddingVertical: 10,
  borderRadius: 25,
  alignItems: 'center',
  flexDirection: 'row',
  justifyContent: 'center',
},
reserveButton: {
  backgroundColor: '#6A0DAD',
  flex: 1,
  marginRight: 5,
},
mapButton: {
  backgroundColor: '#4285F4',
  flex: 1,
  marginLeft: 5,
},
mapButtonText: {
  color: '#FFFFFF',
  fontSize: 14,
  fontWeight: '600',
  marginLeft: 5,
},
disabledButton: {
  backgroundColor: '#CCCCCC',
},
calloutButton: {
  backgroundColor: '#6A0DAD',
  padding: 8,
  borderRadius: 5,
  marginTop: 5,
  alignItems: 'center',
},
calloutButtonText: {
  color: '#FFF',
  fontWeight: 'bold',
},
nearbyButton: {
  flexDirection: 'row',
  alignItems: 'center',
  marginLeft: 10,
  paddingHorizontal: 8,
},
nearbyButtonText: {
  marginLeft: 4,
  color: '#6A0DAD',
  fontSize: 14,
},
nearbyHeader: {
  flexDirection: 'row',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: 15,
  backgroundColor: '#F5F0FA',
  marginBottom: 10,
  borderRadius: 10,
},
nearbyHeaderText: {
  fontSize: 18,
  fontWeight: 'bold',
  color: '#6A0DAD',
},
closeNearbyButton: {
  padding: 5,
},
distanceText: {
  fontSize: 14,
  color: '#666',
  marginBottom: 8,
  fontStyle: 'italic',
},
});

export default SearchHostel;