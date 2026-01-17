import { IndexFlatL2, IndexFlatIP } from 'faiss-node';
import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';

// Plagiarism detection configuration
export interface PlagiarismConfig {
  similarityThreshold: number;
  embeddingModel: string;
  indexType: 'L2' | 'IP'; // L2 distance or Inner Product
  maxResults: number;
  enableCaching: boolean;
  cacheDirectory?: string;
}

// Content embedding interface
export interface ContentEmbedding {
  id: string;
  content: string;
  embedding: number[];
  metadata: {
    source: string;
    type: 'text' | 'image_description' | 'title';
    createdAt: Date;
    assetId?: string;
    briefId?: string;
  };
}

// Similarity result interface
export interface SimilarityResult {
  id: string;
  content: string;
  similarity: number;
  metadata: ContentEmbedding['metadata'];
}

// Plagiarism detection result
export interface PlagiarismDetectionResult {
  isPlagiarized: boolean;
  confidence: number;
  similarContent: SimilarityResult[];
  threshold: number;
  analysisMetadata: {
    embeddingTime: number;
    searchTime: number;
    totalTime: number;
    contentLength: number;
    embeddingDimensions: number;
  };
}

// FAISS-based Plagiarism Detection Service
export class PlagiarismDetectionService {
  private config: PlagiarismConfig;
  private openai: OpenAI | null = null;
  private index: IndexFlatL2 | IndexFlatIP | null = null;
  private embeddings: Map<string, ContentEmbedding> = new Map();
  private isInitialized: boolean = false;

  constructor(config?: Partial<PlagiarismConfig>) {
    this.config = {
      similarityThreshold: 0.85, // High threshold for plagiarism detection
      embeddingModel: 'text-embedding-3-small',
      indexType: 'IP', // Inner Product for cosine similarity
      maxResults: 10,
      enableCaching: true,
      cacheDirectory: './data/embeddings',
      ...config
    };

    this.initializeServices();
  }

  // Initialize OpenAI and FAISS services
  private async initializeServices(): Promise<void> {
    try {
      // Initialize OpenAI for embeddings
      if (process.env.OPENAI_API_KEY) {
        this.openai = new OpenAI({
          apiKey: process.env.OPENAI_API_KEY,
        });
      } else {
        console.warn('OpenAI API key not found. Plagiarism detection will use mock embeddings.');
      }

      // Initialize FAISS index
      await this.initializeFAISSIndex();

      // Load cached embeddings if available
      if (this.config.enableCaching) {
        await this.loadCachedEmbeddings();
      }

      this.isInitialized = true;
      console.log('Plagiarism detection service initialized successfully');

    } catch (error) {
      console.error('Failed to initialize plagiarism detection service:', error);
      throw error;
    }
  }

  // Initialize FAISS index
  private async initializeFAISSIndex(): Promise<void> {
    try {
      const dimensions = 1536; // text-embedding-3-small dimensions

      if (this.config.indexType === 'L2') {
        this.index = new IndexFlatL2(dimensions);
      } else {
        this.index = new IndexFlatIP(dimensions);
      }

      console.log(`FAISS ${this.config.indexType} index initialized with ${dimensions} dimensions`);
    } catch (error) {
      console.error('Failed to initialize FAISS index:', error);
      throw error;
    }
  }

  // Generate embedding for content
  private async generateEmbedding(content: string): Promise<number[]> {
    if (!this.openai) {
      // Return mock embedding for testing/fallback
      return this.generateMockEmbedding(content);
    }

    try {
      const response = await this.openai.embeddings.create({
        model: this.config.embeddingModel,
        input: content,
      });

      return response.data[0].embedding;
    } catch (error) {
      console.error('Failed to generate embedding:', error);
      // Fallback to mock embedding
      return this.generateMockEmbedding(content);
    }
  }

  // Generate mock embedding for testing/fallback
  private generateMockEmbedding(content: string): number[] {
    // Create a deterministic but varied embedding based on content
    const hash = this.simpleHash(content);
    const embedding: number[] = [];
    
    for (let i = 0; i < 1536; i++) {
      // Use hash and position to create pseudo-random but deterministic values
      const value = Math.sin(hash + i) * 0.5;
      embedding.push(value);
    }

    // Normalize the embedding
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    return embedding.map(val => val / magnitude);
  }

  // Simple hash function for mock embeddings
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  // Add content to the plagiarism detection index
  public async addContent(contentEmbedding: ContentEmbedding): Promise<void> {
    if (!this.isInitialized) {
      await this.initializeServices();
    }

    try {
      // Generate embedding if not provided
      if (!contentEmbedding.embedding || contentEmbedding.embedding.length === 0) {
        contentEmbedding.embedding = await this.generateEmbedding(contentEmbedding.content);
      }

      // Add to FAISS index
      if (this.index) {
        this.index.add(contentEmbedding.embedding);
      }

      // Store in memory map
      this.embeddings.set(contentEmbedding.id, contentEmbedding);

      // Cache if enabled
      if (this.config.enableCaching) {
        await this.cacheEmbedding(contentEmbedding);
      }

      console.log(`Added content to plagiarism index: ${contentEmbedding.id}`);
    } catch (error) {
      console.error('Failed to add content to plagiarism index:', error);
      throw error;
    }
  }

  // Check content for plagiarism
  public async checkPlagiarism(
    content: string,
    excludeIds: string[] = []
  ): Promise<PlagiarismDetectionResult> {
    const startTime = Date.now();

    if (!this.isInitialized) {
      await this.initializeServices();
    }

    try {
      // Generate embedding for the content to check
      const embeddingStartTime = Date.now();
      const queryEmbedding = await this.generateEmbedding(content);
      const embeddingTime = Date.now() - embeddingStartTime;

      // Search for similar content
      const searchStartTime = Date.now();
      const similarContent = await this.searchSimilarContent(
        queryEmbedding,
        excludeIds
      );
      const searchTime = Date.now() - searchStartTime;

      // Determine if content is plagiarized
      const maxSimilarity = similarContent.length > 0 ? similarContent[0].similarity : 0;
      const isPlagiarized = maxSimilarity >= this.config.similarityThreshold;

      const totalTime = Date.now() - startTime;

      return {
        isPlagiarized,
        confidence: maxSimilarity,
        similarContent,
        threshold: this.config.similarityThreshold,
        analysisMetadata: {
          embeddingTime,
          searchTime,
          totalTime,
          contentLength: content.length,
          embeddingDimensions: queryEmbedding.length
        }
      };

    } catch (error) {
      console.error('Plagiarism check failed:', error);
      throw error;
    }
  }

  // Search for similar content in the index
  private async searchSimilarContent(
    queryEmbedding: number[],
    excludeIds: string[] = []
  ): Promise<SimilarityResult[]> {
    if (!this.index || this.embeddings.size === 0) {
      return [];
    }

    try {
      // Search FAISS index
      const k = Math.min(this.config.maxResults, this.embeddings.size);
      const results = this.index.search(queryEmbedding, k);

      // Convert results to similarity results
      const similarityResults: SimilarityResult[] = [];
      const embeddingArray = Array.from(this.embeddings.values());

      for (let i = 0; i < results.labels.length; i++) {
        const index = results.labels[i];
        const distance = results.distances[i];
        
        if (index >= 0 && index < embeddingArray.length) {
          const embedding = embeddingArray[index];
          
          // Skip excluded IDs
          if (excludeIds.includes(embedding.id)) {
            continue;
          }

          // Convert distance to similarity score
          let similarity: number;
          if (this.config.indexType === 'L2') {
            // For L2 distance, convert to similarity (lower distance = higher similarity)
            similarity = 1 / (1 + distance);
          } else {
            // For Inner Product, the result is already a similarity score
            similarity = Math.max(0, Math.min(1, distance));
          }

          similarityResults.push({
            id: embedding.id,
            content: embedding.content,
            similarity,
            metadata: embedding.metadata
          });
        }
      }

      // Sort by similarity (highest first) and return top results
      return similarityResults
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, this.config.maxResults);

    } catch (error) {
      console.error('Failed to search similar content:', error);
      return [];
    }
  }

  // Update similarity threshold
  public updateSimilarityThreshold(threshold: number): void {
    if (threshold < 0 || threshold > 1) {
      throw new Error('Similarity threshold must be between 0 and 1');
    }
    this.config.similarityThreshold = threshold;
    console.log(`Updated similarity threshold to ${threshold}`);
  }

  // Get current configuration
  public getConfiguration(): PlagiarismConfig {
    return { ...this.config };
  }

  // Get index statistics
  public getIndexStats(): {
    totalEmbeddings: number;
    indexSize: number;
    isInitialized: boolean;
    configuration: PlagiarismConfig;
  } {
    return {
      totalEmbeddings: this.embeddings.size,
      indexSize: this.index ? this.index.ntotal() : 0,
      isInitialized: this.isInitialized,
      configuration: this.config
    };
  }

  // Cache embedding to disk
  private async cacheEmbedding(embedding: ContentEmbedding): Promise<void> {
    if (!this.config.cacheDirectory) return;

    try {
      // Ensure cache directory exists
      if (!fs.existsSync(this.config.cacheDirectory)) {
        fs.mkdirSync(this.config.cacheDirectory, { recursive: true });
      }

      const filePath = path.join(this.config.cacheDirectory, `${embedding.id}.json`);
      await fs.promises.writeFile(filePath, JSON.stringify(embedding, null, 2));
    } catch (error) {
      console.error('Failed to cache embedding:', error);
      // Don't throw - caching is optional
    }
  }

  // Load cached embeddings from disk
  private async loadCachedEmbeddings(): Promise<void> {
    if (!this.config.cacheDirectory || !fs.existsSync(this.config.cacheDirectory)) {
      return;
    }

    try {
      const files = await fs.promises.readdir(this.config.cacheDirectory);
      const jsonFiles = files.filter(file => file.endsWith('.json'));

      for (const file of jsonFiles) {
        try {
          const filePath = path.join(this.config.cacheDirectory, file);
          const data = await fs.promises.readFile(filePath, 'utf-8');
          const embedding: ContentEmbedding = JSON.parse(data);

          // Add to index and memory
          if (this.index && embedding.embedding) {
            this.index.add(embedding.embedding);
            this.embeddings.set(embedding.id, embedding);
          }
        } catch (error) {
          console.error(`Failed to load cached embedding ${file}:`, error);
        }
      }

      console.log(`Loaded ${this.embeddings.size} cached embeddings`);
    } catch (error) {
      console.error('Failed to load cached embeddings:', error);
    }
  }

  // Clear all embeddings and reset index
  public async clearIndex(): Promise<void> {
    try {
      this.embeddings.clear();
      await this.initializeFAISSIndex();
      
      // Clear cache directory if enabled
      if (this.config.enableCaching && this.config.cacheDirectory) {
        if (fs.existsSync(this.config.cacheDirectory)) {
          const files = await fs.promises.readdir(this.config.cacheDirectory);
          for (const file of files) {
            if (file.endsWith('.json')) {
              await fs.promises.unlink(path.join(this.config.cacheDirectory, file));
            }
          }
        }
      }

      console.log('Plagiarism detection index cleared');
    } catch (error) {
      console.error('Failed to clear plagiarism index:', error);
      throw error;
    }
  }

  // Batch add multiple content items
  public async addContentBatch(contentItems: ContentEmbedding[]): Promise<void> {
    if (!this.isInitialized) {
      await this.initializeServices();
    }

    const batchSize = 10; // Process in batches to avoid overwhelming the API
    
    for (let i = 0; i < contentItems.length; i += batchSize) {
      const batch = contentItems.slice(i, i + batchSize);
      
      // Process batch in parallel
      const promises = batch.map(async (item) => {
        try {
          await this.addContent(item);
        } catch (error) {
          console.error(`Failed to add content item ${item.id}:`, error);
        }
      });

      await Promise.all(promises);
      
      // Small delay between batches to respect rate limits
      if (i + batchSize < contentItems.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    console.log(`Batch added ${contentItems.length} content items to plagiarism index`);
  }
}

// Export singleton instance
export const plagiarismDetectionService = new PlagiarismDetectionService();