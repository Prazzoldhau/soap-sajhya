from django.urls import path

from . import views

urlpatterns = [
    path("", views.index, name="index"),
    path("api/bridge", views.bridge, name="bridge"),
]
