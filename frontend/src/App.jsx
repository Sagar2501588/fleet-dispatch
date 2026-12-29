
import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import "./App.css";
import LocationSearch from "./components/LocationSearch";

const API_BASE = "http://127.0.0.1:8000";

function App() {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const markers = useRef([]);

  const [mapReady, setMapReady] = useState(false);

  const [requests, setRequests] = useState([]);
  const [selectedRequestId, setSelectedRequestId] = useState("");
  const [radiusKm, setRadiusKm] = useState(5);

  const [candidates, setCandidates] = useState([]);
  const [units, setUnits] = useState([]);

  const [requestLocation, setRequestLocation] = useState(null);
  const [serviceZone, setServiceZone] = useState(null);
  const [bufferGeometry, setBufferGeometry] = useState(null);
  const [routeGeometry, setRouteGeometry] = useState(null);

  const [totalCandidates, setTotalCandidates] = useState(0);
  const [totalRanked, setTotalRanked] = useState(0);

  const [loadingRequests, setLoadingRequests] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(null);

  const selectedLocationMarker = useRef(null);
  const selectedRequest = requests.find(
  (item) => String(item.request_id) === String(selectedRequestId)
);

  // -----------------------------------
  // 1. Initialize Mapbox
  // -----------------------------------

  useEffect(() => {
    const token = import.meta.env.VITE_MAPBOX_TOKEN;

    if (!token) {
      setError("Mapbox token is missing.");
      return;
    }

    mapboxgl.accessToken = token;

    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/streets-v12",
      center: [88.3639, 22.5726],
      zoom: 12,
    });

    map.current.addControl(
      new mapboxgl.NavigationControl(),
      "top-right"
    );

    map.current.on("load", () => {
      setMapReady(true);
    });

    return () => {
      markers.current.forEach((marker) => marker.remove());
      markers.current = [];

      map.current?.remove();
      map.current = null;
    };
  }, []);




  // -----------------------------------
  // 2. Fetch Service Requests
  // -----------------------------------

  useEffect(() => {
    const fetchRequests = async () => {
      try {
        setLoadingRequests(true);
        setError("");

        const response = await fetch(
          `${API_BASE}/v1/dispatch/requests`
        );

        if (!response.ok) {
          throw new Error("Unable to load service requests");
        }

        const data = await response.json();
        const requestList = data.requests || [];

        setRequests(requestList);

        if (requestList.length > 0) {
          setSelectedRequestId(
            String(requestList[0].request_id)
          );
        } else {
          setError("No service requests found.");
        }

      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoadingRequests(false);
      }
    };

    fetchRequests();
  }, []);

  // -----------------------------------
  //Handle Location Search Selection
  // Display Selected Location Marker and Zoom Map
  // -----------------------------------
  useEffect(() => {

    if (!mapReady || !map.current || !selectedLocation) {
      return;
    }

    // Remove previous search marker
    if (selectedLocationMarker.current) {
      selectedLocationMarker.current.remove();
    }

    // Create new marker
    selectedLocationMarker.current = new mapboxgl.Marker({
      color: "#7c3aed"
    })
      .setLngLat([
        Number(selectedLocation.lon),
        Number(selectedLocation.lat)
      ])
      .setPopup(
        new mapboxgl.Popup().setText(selectedLocation.address)
      )
      .addTo(map.current);

    // Zoom to selected location
    map.current.flyTo({
      center: [
        Number(selectedLocation.lon),
        Number(selectedLocation.lat)
      ],
      zoom: 16,
      essential: true
    });

  }, [mapReady, selectedLocation]);


  // // -----------------------------------
  // // Load GeoJSON Map Layers
  // // Service Zones + Active Units
  // // -----------------------------------

  // useEffect(() => {

  //   if (!mapReady || !map.current) return;

  //   const mapInstance = map.current;

  //   // Empty GeoJSON FeatureCollection
  //   const emptyGeoJSON = {
  //     type: "FeatureCollection",
  //     features: []
  //   };

  //   // -----------------------------------
  //   // 1. Add Service Zone Source
  //   // -----------------------------------

  //   if (!mapInstance.getSource("service-zones-layer")) {

  //     mapInstance.addSource("service-zones-layer", {
  //       type: "geojson",
  //       data: emptyGeoJSON
  //     });

  //   }

  //   // -----------------------------------
  //   // 2. Add Active Units Source
  //   // -----------------------------------

  //   if (!mapInstance.getSource("active-units-layer")) {

  //     mapInstance.addSource("active-units-layer", {
  //       type: "geojson",
  //       data: emptyGeoJSON
  //     });

  //   }

  //   // -----------------------------------
  //   // 3. Service Zones Polygon Layer
  //   // -----------------------------------

  //   if (!mapInstance.getLayer("service-zones-fill")) {

  //     mapInstance.addLayer({
  //       id: "service-zones-fill",
  //       type: "fill",
  //       source: "service-zones-layer",
  //       paint: {
  //         "fill-color": "#16a34a",
  //         "fill-opacity": 0.15
  //       }
  //     });

  //   }

  //   // Service Zone Boundary

  //   if (!mapInstance.getLayer("service-zones-outline")) {

  //     mapInstance.addLayer({
  //       id: "service-zones-outline",
  //       type: "line",
  //       source: "service-zones-layer",
  //       paint: {
  //         "line-color": "#15803d",
  //         "line-width": 2
  //       }
  //     });

  //   }

  //   // -----------------------------------
  //   // 4. Active Units Point Layer
  //   // -----------------------------------

  //   if (!mapInstance.getLayer("active-units-points")) {

  //     mapInstance.addLayer({
  //       id: "active-units-points",
  //       type: "circle",
  //       source: "active-units-layer",
  //       paint: {
  //         "circle-radius": 7,
  //         "circle-color": [
  //           "match",
  //           ["get", "status"],
  //           "Available", "#16a34a",
  //           "Busy", "#f59e0b",
  //           "#2563eb"
  //         ],
  //         "circle-stroke-width": 2,
  //         "circle-stroke-color": "#ffffff"
  //       }
  //     });

  //   }


  //   // -----------------------------------
  //   // 5. Fetch GeoJSON from FastAPI
  //   // Debounced BBOX-based Loading
  //   // -----------------------------------

  //   let debounceTimer;
  //   let controller;

  //   const loadMapLayers = () => {

  //     clearTimeout(debounceTimer);

  //     debounceTimer = setTimeout(async () => {

  //       // Cancel previous request
  //       if (controller) {
  //         controller.abort();
  //       }

  //       controller = new AbortController();

  //       try {

  //         const bounds = mapInstance.getBounds();

  //         const bbox = [
  //           bounds.getWest(),
  //           bounds.getSouth(),
  //           bounds.getEast(),
  //           bounds.getNorth()
  //         ].join(",");

  //         const response = await fetch(
  //           `${API_BASE}/v1/map/layers?bbox=${encodeURIComponent(bbox)}`,
  //           {
  //             signal: controller.signal
  //           }
  //         );

  //         if (!response.ok) {
  //           throw new Error("Unable to load GeoJSON map layers");
  //         }

  //         const data = await response.json();

  //         console.log("GeoJSON Map Layers Loaded:", data);

  //         console.log(
  //           "Service Zones:",
  //           data.service_zones.features.length
  //         );

  //         console.log(
  //           "Active Units:",
  //           data.active_units.features.length
  //         );

  //         // Update Service Zones
  //         mapInstance
  //           .getSource("service-zones-layer")
  //           .setData(data.service_zones);

  //         // Update Active Units
  //         mapInstance
  //           .getSource("active-units-layer")
  //           .setData(data.active_units);

  //       } catch (error) {

  //         if (error.name !== "AbortError") {
  //           console.error("Map Layer Error:", error);
  //         }

  //       }

  //     }, 300);

  //   };

  //   // Initial Layer Loading
  //   loadMapLayers();

  //   // Reload Layers after Map Movement
  //   mapInstance.on("moveend", loadMapLayers);

  //   return () => {

  //     clearTimeout(debounceTimer);

  //     if (controller) {
  //       controller.abort();
  //     }

  //     mapInstance.off("moveend", loadMapLayers);

  //   };

  //   // Initial Layer Loading
  //   loadMapLayers();

  //   // Reload Layers when Map Moves or Zooms
  //   mapInstance.on("moveend", loadMapLayers);

  //   return () => {
  //     mapInstance.off("moveend", loadMapLayers);
  //   };

  // }, [mapReady]);


  // -----------------------------------
  // 6. Load Mapbox Vector Tile Layers
  // Service Zones + Units
  // -----------------------------------

  useEffect(() => {

    if (!mapReady || !map.current) return;

    const mapInstance = map.current;

    // -----------------------------------
    // 1. Service Zones MVT Source
    // -----------------------------------

    if (!mapInstance.getSource("service-zones-mvt")) {

      mapInstance.addSource("service-zones-mvt", {
        type: "vector",
        tiles: [
          `${API_BASE}/v1/tiles/service_zones/{z}/{x}/{y}.mvt`
        ],
        minzoom: 0,
        maxzoom: 22
      });

    }

    // -----------------------------------
    // 2. Units MVT Source
    // -----------------------------------

    if (!mapInstance.getSource("units-mvt")) {

      mapInstance.addSource("units-mvt", {
        type: "vector",
        tiles: [
          `${API_BASE}/v1/tiles/units/{z}/{x}/{y}.mvt`
        ],
        minzoom: 0,
        maxzoom: 22
      });

    }

    // -----------------------------------
    // 3. Service Zones Fill Layer
    // -----------------------------------

    if (!mapInstance.getLayer("service-zones-mvt-fill")) {

      mapInstance.addLayer({
        id: "service-zones-mvt-fill",
        type: "fill",
        source: "service-zones-mvt",
        "source-layer": "service_zones",
        paint: {
          "fill-color": "#16a34a",
          "fill-opacity": 0.15
        }
      });

    }

    // -----------------------------------
    // 4. Service Zones Outline
    // -----------------------------------

    if (!mapInstance.getLayer("service-zones-mvt-outline")) {

      mapInstance.addLayer({
        id: "service-zones-mvt-outline",
        type: "line",
        source: "service-zones-mvt",
        "source-layer": "service_zones",
        paint: {
          "line-color": "#15803d",
          "line-width": 2
        }
      });

    }

    // -----------------------------------
    // 5. Units Point Layer
    // Available / Busy / Offline
    // -----------------------------------

    if (!mapInstance.getLayer("units-mvt-points")) {

      mapInstance.addLayer({
        id: "units-mvt-points",
        type: "circle",
        source: "units-mvt",
        "source-layer": "units",
        paint: {
          "circle-radius": 7,

          "circle-color": [
            "match",
            ["get", "status"],
            "Available", "#16a34a",
            "Busy", "#f59e0b",
            "Offline", "#64748b",
            "#2563eb"
          ],

          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff"
        }
      });

    }

    console.log("MVT Map Layers Initialized");

    // -----------------------------------
    // 6. Console: Visible BBOX Feature Count
    // -----------------------------------

    const logVisibleFeatureCounts = () => {

      const bounds = mapInstance.getBounds();

      const bbox = [
        bounds.getWest(),
        bounds.getSouth(),
        bounds.getEast(),
        bounds.getNorth()
      ];

      // Query currently rendered Service Zones
      const zoneFeatures = mapInstance.queryRenderedFeatures({
        layers: ["service-zones-mvt-fill"]
      });

      // Query currently rendered Units
      const unitFeatures = mapInstance.queryRenderedFeatures({
        layers: ["units-mvt-points"]
      });

      // Remove duplicate features
      const uniqueFeatures = (features) => {
        const unique = new Map();

        features.forEach((feature) => {
          const id = feature.properties?.id ?? feature.id;

          if (id !== undefined && id !== null) {
            unique.set(String(id), feature);
          }
        });

        return [...unique.values()];
      };

      const uniqueZones = uniqueFeatures(zoneFeatures);
      const uniqueUnits = uniqueFeatures(unitFeatures);

      // Count Unit Status
      const availableUnits = uniqueUnits.filter(
        (f) => f.properties?.status === "Available"
      ).length;

      const busyUnits = uniqueUnits.filter(
        (f) => f.properties?.status === "Busy"
      ).length;

      const offlineUnits = uniqueUnits.filter(
        (f) => f.properties?.status === "Offline"
      ).length;

      console.group("MVT Visible Feature Statistics");
      console.log("Current BBOX:", bbox);
      console.log("Service Zones:", uniqueZones.length);
      console.log("Total Units:", uniqueUnits.length);
      // console.log("Available Units:", availableUnits);
      // console.log("Busy Units:", busyUnits);
      // console.log("Offline Units:", offlineUnits);
      console.groupEnd();

    };

    // Log after visible map tiles finish rendering
    mapInstance.on("idle", logVisibleFeatureCounts);

    console.log("MVT Map Layers Initialized");

    return () => {
      mapInstance.off("idle", logVisibleFeatureCounts);
    };


  }, [mapReady]);

  // -----------------------------------
  // 3. Find Nearest Units
  // -----------------------------------
  // const findNearestUnits = async () => {
  //   if (!selectedRequestId) {
  //     setError("Please select a service request.");
  //     return;
  //   }

  //   try {
  //     setLoading(true);
  //     setError("");

  //     // Clear previous results
  //     setCandidates([]);
  //     setUnits([]);
  //     setRouteGeometry(null);
  //     setRequestLocation(null);
  //     setServiceZone(null);
  //     setBufferGeometry(null);

  //     const response = await fetch(
  //       `${API_BASE}/v1/dispatch/rank`,
  //       {
  //         method: "POST",
  //         headers: {
  //           "Content-Type": "application/json",
  //         },
  //         body: JSON.stringify({
  //           request_id: Number(selectedRequestId),
  //           radiusKm: Number(radiusKm),
  //         }),
  //       }
  //     );

  //     const result = await response.json();
  //     console.log("Route GeoJSON:", result.route);
  //     console.log("Route Geometry:", result.route?.geometry);

  //     if (!response.ok) {
  //       throw new Error(
  //         result.detail || "Unable to find nearest units"
  //       );
  //     }

  //     // Stage 1: PostGIS Candidates (Maximum 10)
  //     const candidateList = (result.candidates || []).slice(0, 10);

  //     setCandidates(candidateList);
  //     setTotalCandidates(candidateList.length);

  //     // Stage 2: OSRM Ranked Units (Top 5)
  //     setUnits(result.ranked_units || []);
  //     setTotalRanked(result.total_ranked || 0);

  //     // Request Location
  //     setRequestLocation(result.request_location || null);

  //     // Service Zone Geometry
  //     setServiceZone(result.service_zone || null);

  //     // Search Radius Buffer Geometry
  //     setBufferGeometry(result.buffer_geometry || null);

  //     // Best Unit Route
  //     setRouteGeometry(result.route?.geometry || null);

  //     // Move Map to Selected Request
  //     if (map.current && result.request_location) {
  //       map.current.flyTo({
  //         center: [
  //           result.request_location.lon,
  //           result.request_location.lat,
  //         ],
  //         zoom: 13,
  //         essential: true,
  //       });
  //     }

  //   } catch (err) {
  //     console.error(err);
  //     setError(err.message || "Unable to fetch units");
  //   } finally {
  //     setLoading(false);
  //   }
  // };


const findNearestUnits = async () => {
  if (!selectedRequest) {
    setError("Please select a service request.");
    return;
  }

  const lat = Number(selectedRequest.latitude);
  const lon = Number(selectedRequest.longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    setError("Invalid service request coordinates.");
    return;
  }

  try {
    setLoading(true);
    setError("");

    setCandidates([]);
    setUnits([]);
    setRouteGeometry(null);
    setRequestLocation(null);
    setServiceZone(null);
    setBufferGeometry(null);

    const response = await fetch(
      `${API_BASE}/v1/dispatch/rank`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lat,
          lon,
          radiusKm: Number(radiusKm),
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.detail || "Unable to find nearest units"
      );
    }

    const candidateList = (result.candidates || []).slice(0, 10);

    setCandidates(candidateList);
    setTotalCandidates(result.total_candidates || 0);

    setUnits(result.ranked_units || []);
    setTotalRanked(result.total_ranked || 0);

    setRequestLocation(result.request_location || null);
    setServiceZone(result.service_zone || null);
    setBufferGeometry(result.buffer_geometry || null);
    setRouteGeometry(result.route?.geometry || null);

    if (map.current && result.request_location) {
      map.current.flyTo({
        center: [
          result.request_location.lon,
          result.request_location.lat,
        ],
        zoom: 13,
        essential: true,
      });
    }

  } catch (err) {
    console.error(err);
    setError(err.message || "Unable to fetch units");
  } finally {
    setLoading(false);
  }
};



  // -----------------------------------
  // 4. Display Markers and Route
  // -----------------------------------


  useEffect(() => {
    if (!mapReady || !map.current) return;

    const mapInstance = map.current;

    // Remove previous markers
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];

    // Remove previous layers
    [
      "best-route-line",
      "service-zone-outline",
      "service-zone-fill",
      "search-buffer-outline",
      "search-buffer-fill",
    ].forEach((layerId) => {
      if (mapInstance.getLayer(layerId)) {
        mapInstance.removeLayer(layerId);
      }
    });

    // Remove previous sources
    ["best-route", "service-zone", "search-buffer"].forEach(
      (sourceId) => {
        if (mapInstance.getSource(sourceId)) {
          mapInstance.removeSource(sourceId);
        }
      }
    );

    // 1. Search Radius Buffer
    if (bufferGeometry) {
      mapInstance.addSource("search-buffer", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: bufferGeometry,
        },
      });

      mapInstance.addLayer({
        id: "search-buffer-fill",
        type: "fill",
        source: "search-buffer",
        paint: {
          "fill-color": "#3b82f6",
          "fill-opacity": 0.12,
        },
      });

      mapInstance.addLayer({
        id: "search-buffer-outline",
        type: "line",
        source: "search-buffer",
        paint: {
          "line-color": "#2563eb",
          "line-width": 2,
          "line-dasharray": [2, 2],
        },
      });
    }

    // 2. Selected Service Zone
    if (serviceZone?.geometry) {
      mapInstance.addSource("service-zone", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: serviceZone.geometry,
        },
      });

      mapInstance.addLayer({
        id: "service-zone-fill",
        type: "fill",
        source: "service-zone",
        paint: {
          "fill-color": "#16a34a",
          "fill-opacity": 0.20,
        },
      });

      mapInstance.addLayer({
        id: "service-zone-outline",
        type: "line",
        source: "service-zone",
        paint: {
          "line-color": "#15803d",
          "line-width": 3,
        },
      });
    }

    // 3. Request Marker
    if (requestLocation) {
      const requestMarker = new mapboxgl.Marker({
        color: "#e63946",
      })
        .setLngLat([
          requestLocation.lon,
          requestLocation.lat,
        ])
        .setPopup(
          new mapboxgl.Popup().setText(
            `Request ${selectedRequestId}`
          )
        )
        .addTo(mapInstance);

      markers.current.push(requestMarker);
    }

    // 4. Candidate Markers
    const rankedIds = new Set(
      units.map((unit) => Number(unit.id))
    );

    candidates.slice(0, 10).forEach((candidate) => {
      const rankedUnit = units.find(
        (unit) => Number(unit.id) === Number(candidate.id)
      );

      let markerColor = "#f59e0b";
      let markerLabel = "Other Candidate";

      if (rankedUnit) {
        if (rankedUnit.rank === 1) {
          markerColor = "#16a34a";
          markerLabel = "Rank 1 - Best Unit";
        } else {
          markerColor = "#2563eb";
          markerLabel = `Rank ${rankedUnit.rank}`;
        }
      }

      const marker = new mapboxgl.Marker({
        color: markerColor,
      })
        .setLngLat([
          candidate.longitude,
          candidate.latitude,
        ])
        .setPopup(
          new mapboxgl.Popup().setText(
            `${candidate.unit_name} | ${markerLabel}`
          )
        )
        .addTo(mapInstance);

      markers.current.push(marker);
    });

    // 5. Best Unit Route
    if (routeGeometry) {
      mapInstance.addSource("best-route", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: routeGeometry,
        },
      });

      mapInstance.addLayer({
        id: "best-route-line",
        type: "line",
        source: "best-route",
        paint: {
          "line-color": "#1d4ed8",
          "line-width": 5,
        },
      });
    }

  }, [
    mapReady,
    candidates,
    units,
    requestLocation,
    serviceZone,
    bufferGeometry,
    routeGeometry,
    selectedRequestId,
  ]);

  // -----------------------------------
  // 5. Dashboard UI
  // -----------------------------------

  return (
    <div className="app">

      <header>Fleet Dispatch Dashboard</header>

      <div className="dashboard">

        {/* Map */}

        <section className="map-section">
          <div
            ref={mapContainer}
            className="map-container"
          />

          {/* Map Legend */}

          <div className="map-legend">
            <p>
              <span className="legend-dot red"></span>
              Request
            </p>

            <p>
              <span className="legend-dot green"></span>
              Rank 1
            </p>

            <p>
              <span className="legend-dot blue"></span>
              Ranked Units
            </p>

            <p>
              <span className="legend-dot orange"></span>
              Other Candidates
            </p>

            <p>
              <span className="legend-area zone"></span>
              Service Zone
            </p>


            {/* Active Units Legend */}

            <p>
              <span
                className="legend-dot"
                style={{ backgroundColor: "#16a34a" }}
              ></span>
              Available Units
            </p>

            <p>
              <span
                className="legend-dot"
                style={{ backgroundColor: "#f59e0b" }}
              ></span>
              Busy Units
            </p>


            <p>
              <span className="legend-area buffer"></span>
              Search Radius Buffer
            </p>
          </div>
        </section>

        {/* Sidebar */}

        <aside className="sidebar">

          <h3>Fleet Dispatch</h3>

          <LocationSearch
            onLocationSelect={setSelectedLocation}
          />

          {/* Request Selection */}

          <label>Select Service Request</label>

          <select
            value={selectedRequestId}
            onChange={(e) =>
              setSelectedRequestId(e.target.value)
            }
            disabled={loadingRequests || requests.length === 0}
          >
            {loadingRequests && (
              <option value="">Loading requests...</option>
            )}

            {requests.map((item) => (
              <option
                key={item.request_id}
                value={item.request_id}
              >
                Request {item.request_id} - {item.request_status}
              </option>
            ))}
          </select>

          {/* Radius */}

          <label>Search Radius (km)</label>

          <input
            type="number"
            min="0.1"
            step="0.5"
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
            placeholder="Enter radius in km"
          />

          {/* Search Button */}

          <button
            onClick={findNearestUnits}
            disabled={
              loading ||
              loadingRequests ||
              // !selectedRequestId ||
              !selectedRequest ||
              !radiusKm ||
              Number(radiusKm) <= 0
            }
          >
            {loading ? "Searching..." : "Find Nearest Units"}
          </button>

          {error && (
            <p className="error">{error}</p>
          )}

          {/* Request Information */}

          {requestLocation && (
            <div className="unit-card">
              <h4>Selected Request Location</h4>

              <p>Latitude: {requestLocation.lat}</p>
              <p>Longitude: {requestLocation.lon}</p>
            </div>
          )}

          {/* Service Zone */}

          {serviceZone && (
            <div className="unit-card zone-card">
              <h4>Request Service Zone</h4>

              <p>Zone ID: {serviceZone.zone_id ?? "Not found"}</p>

              <p>
                Zone Name: {serviceZone.zone_name || "Outside all zones"}
              </p>
            </div>
          )}

          {/* Summary */}

          {requestLocation && (
            <div className="unit-card">
              <h4>Search Summary</h4>

              <p>Search Radius: {radiusKm} km</p>
              <p>Total Candidates: {totalCandidates}</p>
              <p>Total Ranked: {totalRanked}</p>
            </div>
          )}

          {/* Top 5 Ranked Units */}

          {units.length > 0 && (
            <>
              <h3>Top Ranked Units</h3>

              {units.map((unit) => (
                <div className="unit-card" key={unit.id}>

                  <h4>
                    {unit.rank}. {unit.unit_name}
                  </h4>

                  <p>Vehicle: {unit.vehicle_type}</p>
                  <p>Vehicle Number: {unit.vehicle_number}</p>

                  <p>
                    Road Distance: {unit.road_distance_m} m
                  </p>

                  <p>
                    ETA: {unit.eta_seconds} seconds
                    ({unit.eta_minutes} min)
                  </p>

                  <p>
                    Straight Distance: {unit.straight_distance_m} m
                  </p>

                  <p>Status: {unit.status}</p>

                </div>
              ))}
            </>
          )}

          {/* All Candidates */}

          {candidates.length > 0 && (
            <>
              <h3>All PostGIS Candidates</h3>

              {candidates.map((candidate) => {
                const rankedUnit = units.find(
                  (unit) =>
                    Number(unit.id) === Number(candidate.id)
                );

                return (
                  <div
                    className="unit-card candidate-card"
                    key={candidate.id}
                  >

                    <h4>{candidate.unit_name}</h4>

                    <p>
                      Candidate Rank: {candidate.candidate_rank}
                    </p>

                    <p>
                      Straight Distance: {candidate.straight_distance_m} m
                    </p>

                    <p>
                      Vehicle: {candidate.vehicle_type}
                    </p>

                    <p>
                      Status: {candidate.status}
                    </p>

                    <p>
                      {rankedUnit
                        ? `OSRM Ranked: Rank ${rankedUnit.rank}`
                        : "Not in Top 5 Ranked Units"}
                    </p>

                  </div>
                );
              })}
            </>
          )}

          {!loading && !requestLocation && !error && (
            <p>
              Select a request and click Find Nearest Units.
            </p>
          )}

          {!loading && requestLocation && candidates.length === 0 && (
            <p>No available units found within this radius.</p>
          )}

        </aside>

      </div>
    </div>
  );
}

export default App;
