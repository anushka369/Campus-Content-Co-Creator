"""
FAISS Vector Database Service for Campus Content Co-Creator
Handles content similarity search and plagiarism detection
"""

import os
import json
import numpy as np
import faiss
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from sentence_transformers import SentenceTransformer
import uvicorn

app = FastAPI(title="Campus Content Vector DB", version="1.0.0")

# Global variables
model = None
index = None
content_store = {}
index_path = "/data/faiss_index"

class ContentItem(BaseModel):
    id: str
    content: str
    metadata: Dict[str, Any] = {}

class SimilarityQuery(BaseModel):
    content: str
    threshold: float = 0.8
    limit: int = 10

class SimilarityResult(BaseModel):
    id: str
    content: str
    similarity_score: float
    metadata: Dict[str, Any]

@app.on_event("startup")
async def startup_event():
    """Initialize the vector database and model on startup"""
    global model, index, content_store
    
    print("Initializing FAISS Vector Database Service...")
    
    # Load sentence transformer model
    model = SentenceTransformer('all-MiniLM-L6-v2')
    
    # Initialize or load FAISS index
    if os.path.exists(f"{index_path}.index") and os.path.exists(f"{index_path}_store.json"):
        # Load existing index
        index = faiss.read_index(f"{index_path}.index")
        with open(f"{index_path}_store.json", 'r') as f:
            content_store = json.load(f)
        print(f"Loaded existing index with {index.ntotal} vectors")
    else:
        # Create new index (384 dimensions for all-MiniLM-L6-v2)
        index = faiss.IndexFlatIP(384)  # Inner product for cosine similarity
        content_store = {}
        print("Created new FAISS index")
    
    print("Vector database service ready!")

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "index_size": index.ntotal if index else 0,
        "model_loaded": model is not None
    }

@app.post("/add_content")
async def add_content(item: ContentItem):
    """Add content to the vector database"""
    try:
        # Generate embedding
        embedding = model.encode([item.content])
        embedding = embedding / np.linalg.norm(embedding, axis=1, keepdims=True)  # Normalize for cosine similarity
        
        # Add to FAISS index
        index.add(embedding.astype('float32'))
        
        # Store content and metadata
        content_store[item.id] = {
            "content": item.content,
            "metadata": item.metadata,
            "vector_id": index.ntotal - 1
        }
        
        # Save index and store
        await save_index()
        
        return {"message": "Content added successfully", "id": item.id}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error adding content: {str(e)}")

@app.post("/search_similar", response_model=List[SimilarityResult])
async def search_similar(query: SimilarityQuery):
    """Search for similar content"""
    try:
        if index.ntotal == 0:
            return []
        
        # Generate query embedding
        query_embedding = model.encode([query.content])
        query_embedding = query_embedding / np.linalg.norm(query_embedding, axis=1, keepdims=True)
        
        # Search in FAISS index
        scores, indices = index.search(query_embedding.astype('float32'), min(query.limit, index.ntotal))
        
        results = []
        for score, idx in zip(scores[0], indices[0]):
            if score >= query.threshold:
                # Find content by vector ID
                for content_id, content_data in content_store.items():
                    if content_data["vector_id"] == idx:
                        results.append(SimilarityResult(
                            id=content_id,
                            content=content_data["content"],
                            similarity_score=float(score),
                            metadata=content_data["metadata"]
                        ))
                        break
        
        return results
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error searching content: {str(e)}")

@app.delete("/remove_content/{content_id}")
async def remove_content(content_id: str):
    """Remove content from the vector database"""
    try:
        if content_id not in content_store:
            raise HTTPException(status_code=404, detail="Content not found")
        
        # Note: FAISS doesn't support efficient deletion, so we mark as deleted
        content_store[content_id]["deleted"] = True
        
        await save_index()
        
        return {"message": "Content marked as deleted", "id": content_id}
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error removing content: {str(e)}")

@app.get("/stats")
async def get_stats():
    """Get database statistics"""
    active_content = sum(1 for item in content_store.values() if not item.get("deleted", False))
    
    return {
        "total_vectors": index.ntotal if index else 0,
        "active_content": active_content,
        "deleted_content": len(content_store) - active_content,
        "model_name": "all-MiniLM-L6-v2",
        "embedding_dimension": 384
    }

async def save_index():
    """Save FAISS index and content store to disk"""
    try:
        os.makedirs(os.path.dirname(index_path), exist_ok=True)
        faiss.write_index(index, f"{index_path}.index")
        with open(f"{index_path}_store.json", 'w') as f:
            json.dump(content_store, f)
    except Exception as e:
        print(f"Error saving index: {e}")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)