from pydantic import BaseModel, EmailStr, ConfigDict, Field


from pydantic import BaseModel, Field, model_validator
from pydantic import BaseModel, EmailStr, ConfigDict, Field, field_validator

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserProfileResponse(BaseModel):
    id: int
    name: str
    email: EmailStr

    model_config = ConfigDict(from_attributes=True)




class UserProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    email: EmailStr | None = None

    @field_validator("name", mode="before")
    @classmethod
    def validate_name(cls, value):
        if value is None:
            return value

        if not isinstance(value, str):
            return value

        value = value.strip()

        if not value:
            raise ValueError("Name cannot be empty")

        return value

class HotelAdminCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)
    hotel_id: int = Field(gt=0)




class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1)
    new_password: str = Field(min_length=8, max_length=72)
    confirm_password: str = Field(min_length=1)

    @model_validator(mode="after")
    def check_passwords(self):
        if self.current_password == self.new_password:
            raise ValueError(
                "New password must be different from current password"
            )

        if self.new_password != self.confirm_password:
            raise ValueError("New passwords do not match")
        if len(self.new_password.encode("utf-8")) > 72:
            raise ValueError("New password must not exceed 72 bytes")
        return self
