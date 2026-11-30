from crewai.tools import BaseTool
from typing import Type
from pydantic import BaseModel, Field

from agents.hospital_lookup import format_hospitals_markdown, search_nearby_hospitals


class MyCustomToolInput(BaseModel):
    """Input schema for Hospital Finder Tool."""
    city: str = Field(..., description="City name, e.g., Aurangabad")
    state: str = Field(..., description="State name, e.g., Maharashtra")
    country: str = Field(..., description="Country name, e.g., India")
    limit: int = Field(10, description="Number of hospitals to return (default 10)")


class MyCustomTool(BaseTool):
    name: str = "Hospital Finder Tool"
    description: str = (
        "Fetches top hospitals in a given city using Nominatim OpenStreetMap API, "
        "including phone numbers where OpenStreetMap has them on file."
    )
    args_schema: Type[BaseModel] = MyCustomToolInput

    def _run(self, city: str, state: str, country: str, limit: int = 10) -> str:
        """Fetch real hospitals using OpenStreetMap Nominatim."""
        try:
            hospitals = search_nearby_hospitals(
                city=city, state=state, country=country, limit=limit
            )
            return format_hospitals_markdown(hospitals)
        except Exception as e:
            return f"Error occurred: {str(e)}"