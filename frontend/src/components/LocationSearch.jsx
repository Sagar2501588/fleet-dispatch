
import React, { useState } from "react";

function LocationSearch({ onLocationSelect }) {

    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);


    const handleSearch = async () => {

        if (!query.trim()) return;

        setLoading(true);

        try {
            const response = await fetch(
                `http://127.0.0.1:8000/v1/geocode?q=${encodeURIComponent(query)}`
            );

            if (!response.ok) {
                throw new Error(`API Error: ${response.status}`);
            }

            const data = await response.json();

            setResults(data.results || []);

        } catch (error) {
            console.error("Location search error:", error);
            setResults([]);

        } finally {
            setLoading(false);
        }
    };



    return (
        <div className="location-search">

            <h3>Location Search</h3>

            <input
                type="text"
                placeholder="Search location..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
            />

            <button onClick={handleSearch} disabled={loading}>
                {loading ? "Searching..." : "Search"}
            </button>

            
<div className="search-results">

    {results.map((item) => (
        <div
            key={item.place_id}
            className="result-item"
            onClick={() => onLocationSelect(item)}
            style={{ cursor: "pointer" }}
        >

            <p>{item.address}</p>

            <small>
                Lat: {item.lat}, Lon: {item.lon}
            </small>

            <br />

            <small>
                Category: {item.category} | Type: {item.type_name}
            </small>

        </div>
    ))}

    {!loading && results.length === 0 && query && (
        <p>No locations found.</p>
    )}

</div>


        </div>
    );

}

export default LocationSearch;
