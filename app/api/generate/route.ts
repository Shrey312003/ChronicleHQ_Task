import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function POST(request: Request) {
  try {
    // Log that request was received
    console.log("API route called");

    const body = await request.json();
    console.log("Request body:", body);

    const { text } = body;

    // Validate input
    if (!text || typeof text !== 'string') {
      console.log("Invalid text input");
      return NextResponse.json(
        { error: "Invalid text input" },
        { status: 400 }
      );
    }

    // Check for API key
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY is not set in environment variables");
      return NextResponse.json(
        { error: "API key not configured" },
        { status: 500 }
      );
    }

    console.log("Initializing Gemini API...");
    const genAI = new GoogleGenerativeAI(apiKey);
    // Use one of these models: gemini-pro, gemini-1.5-pro-latest, gemini-2.0-flash-exp
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    // Better prompt for continuation
    const prompt = `Continue writing the following text naturally and coherently. Only provide the continuation, do not repeat the existing text:${text}Continue:`;

    console.log("Sending request to Gemini...");
    const result = await model.generateContent(prompt);
    
    console.log("Received response from Gemini");
    const response = await result.response;
    const completion = response.text();

    console.log("Completion generated:", completion.substring(0, 50) + "...");

    // Validate response
    if (!completion) {
      console.log("Empty response from Gemini");
      return NextResponse.json(
        { error: "Empty response from Gemini" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      completion: completion.trim(),
    });
  } catch (err: any) {
    console.error("Full error object:", err);
    console.error("Error message:", err?.message);
    console.error("Error stack:", err?.stack);
    
    // Handle specific error cases
    if (err?.message?.includes("API key")) {
      return NextResponse.json(
        { error: "Invalid API key" },
        { status: 401 }
      );
    }

    if (err?.message?.includes("quota")) {
      return NextResponse.json(
        { error: "API quota exceeded" },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: err?.message || "Failed to generate completion" },
      { status: 500 }
    );
  }
}